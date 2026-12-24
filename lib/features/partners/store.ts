import {
	and,
	arrayContains,
	desc,
	eq,
	gt,
	inArray,
	isNotNull,
	isNull,
	sql,
} from "drizzle-orm";
import { db } from "@/db";
import {
	partnerApplications,
	partnerAudit,
	partnerCredentials,
	partnerRateLimits,
	partnerWebhooks,
	partners,
} from "@/db/partners";
import { users } from "@/db/users";
import { checkCredential, createCredential } from "./credentials";
import { digestSecret, type PartnerApplication } from "./onboarding";
import { isPartnerScopeSet, submissionScope } from "./scopes";

export async function consumePartnerRate(
	bucket: string,
	limit: number,
	executor: Pick<typeof db, "insert"> = db,
) {
	const rows = await executor
		.insert(partnerRateLimits)
		.values({ bucket, count: 1, resetAt: sql`now() + interval '1 hour'` })
		.onConflictDoUpdate({
			target: partnerRateLimits.bucket,
			set: {
				count: sql`CASE WHEN ${partnerRateLimits.resetAt} <= now() THEN 1 ELSE ${partnerRateLimits.count} + 1 END`,
				resetAt: sql`CASE WHEN ${partnerRateLimits.resetAt} <= now() THEN excluded.reset_at ELSE ${partnerRateLimits.resetAt} END`,
			},
			where: sql`${partnerRateLimits.resetAt} <= now() OR ${partnerRateLimits.count} < ${limit}`,
		})
		.returning({ count: partnerRateLimits.count });
	return rows.length > 0;
}

const activeApplication = inArray(partnerApplications.status, [
	"pending",
	"approved",
]);

export async function stagePartnerApplication(
	applicantUserId: string,
	input: PartnerApplication,
	challengeDigest: string,
) {
	const dedupe = digestSecret(
		JSON.stringify([
			input.email,
			new URL(input.website).hostname.replace(/^www\./, ""),
			input.app.normalize("NFKC").toLowerCase().replace(/\s+/g, " "),
		]),
	);
	return db.transaction(async (tx) => {
		const [existing] = await tx
			.select({ id: partnerApplications.id })
			.from(partnerApplications)
			.where(and(eq(partnerApplications.dedupe, dedupe), activeApplication))
			.limit(1);
		if (existing) return "duplicate";
		if (!(await consumePartnerRate(`apply:user:${applicantUserId}`, 3, tx)))
			return "limited";
		if (
			!(await consumePartnerRate(
				`apply:email:${digestSecret(input.email)}`,
				3,
				tx,
			))
		)
			return "limited";

		await tx.insert(partnerApplications).values({
			...input,
			applicantUserId,
			dedupe,
			challengeDigest,
			challengeExpiresAt: sql`now() + interval '30 minutes'`,
		});
		return "stored";
	});
}

export async function discardPartnerChallenge(digest: string) {
	await db
		.delete(partnerApplications)
		.where(
			and(
				eq(partnerApplications.challengeDigest, digest),
				eq(partnerApplications.status, "unverified"),
			),
		);
}

export async function confirmPartnerApplication(
	applicantUserId: string,
	digest: string,
) {
	return db.transaction(async (tx) => {
		const [application] = await tx
			.select({
				id: partnerApplications.id,
				dedupe: partnerApplications.dedupe,
			})
			.from(partnerApplications)
			.where(
				and(
					eq(partnerApplications.applicantUserId, applicantUserId),
					eq(partnerApplications.challengeDigest, digest),
					gt(partnerApplications.challengeExpiresAt, sql`now()`),
				),
			)
			.for("update");
		if (!application) return false;

		// Different outstanding codes for the same application serialize here.
		await tx.execute(
			sql`SELECT pg_advisory_xact_lock(hashtextextended(${application.dedupe}, 0))`,
		);
		const [existing] = await tx
			.select({ id: partnerApplications.id })
			.from(partnerApplications)
			.where(
				and(
					eq(partnerApplications.dedupe, application.dedupe),
					activeApplication,
				),
			)
			.limit(1);
		if (existing) {
			await tx
				.delete(partnerApplications)
				.where(eq(partnerApplications.id, application.id));
			return true;
		}
		const rows = await tx
			.update(partnerApplications)
			.set({ status: "pending", challengeDigest: null, verifiedAt: sql`now()` })
			.where(
				and(
					eq(partnerApplications.id, application.id),
					gt(partnerApplications.challengeExpiresAt, sql`clock_timestamp()`),
				),
			)
			.returning({ id: partnerApplications.id });
		return rows.length === 1;
	});
}

export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function lockAdmin(tx: Transaction, actorId: string) {
	const [actor] = await tx
		.select({ id: users.id })
		.from(users)
		.where(
			and(
				eq(users.id, actorId),
				eq(users.role, "admin"),
				eq(users.isActive, true),
			),
		)
		.for("share");
	return Boolean(actor);
}

export async function decidePartnerApplication(
	actorId: string,
	applicationId: string,
	decision: "approved" | "rejected",
	reason: string,
	requestedGrants: unknown = [],
) {
	const approvedScopes =
		decision === "approved" && isPartnerScopeSet(requestedGrants)
			? requestedGrants
			: null;
	if (decision === "approved" && !approvedScopes) return false;
	return db.transaction(async (tx) => {
		if (!(await lockAdmin(tx, actorId))) return false;
		const [application] = await tx
			.update(partnerApplications)
			.set({ status: decision })
			.where(
				and(
					eq(partnerApplications.id, applicationId),
					eq(partnerApplications.status, "pending"),
					isNotNull(partnerApplications.verifiedAt),
					approvedScopes
						? arrayContains(partnerApplications.scopes, approvedScopes)
						: undefined,
				),
			)
			.returning({ id: partnerApplications.id });
		if (!application) return false;

		if (approvedScopes)
			await tx.insert(partners).values({ applicationId, approvedScopes });
		await tx.insert(partnerAudit).values({
			actorId,
			applicationId,
			event: decision,
			reason: reason || null,
		});
		return true;
	});
}

export async function changePartnerCredential(
	actorId: string,
	partnerId: string,
	change:
		| {
				event: "issued";
				credential: NonNullable<ReturnType<typeof createCredential>>;
		  }
		| {
				event: "rotated";
				credentialId: string;
				credential: NonNullable<ReturnType<typeof createCredential>>;
		  }
		| { event: "revoked"; credentialId: string },
) {
	return db.transaction(async (tx) => {
		if (!(await lockAdmin(tx, actorId))) return false;
		const [partner] = await tx
			.select({
				applicationId: partners.applicationId,
				approvedScopes: partners.approvedScopes,
			})
			.from(partners)
			.where(eq(partners.id, partnerId))
			.for("no key update");
		if (!partner) return false;

		const [application] = await tx
			.select({ id: partnerApplications.id })
			.from(partnerApplications)
			.where(
				and(
					eq(partnerApplications.id, partner.applicationId),
					eq(partnerApplications.status, "approved"),
				),
			);
		if (
			!application ||
			("credential" in change &&
				(partner.approvedScopes.length !==
					change.credential.record.scopes.length ||
					!partner.approvedScopes.every((scope) =>
						change.credential.record.scopes.includes(scope),
					)))
		)
			return false;

		const [current] = await tx
			.select({ id: partnerCredentials.id })
			.from(partnerCredentials)
			.where(
				and(
					eq(partnerCredentials.partnerId, partnerId),
					isNull(partnerCredentials.revokedAt),
				),
			);
		if (
			change.event === "issued" ? current : current?.id !== change.credentialId
		)
			return false;

		if (current) {
			await tx
				.update(partnerCredentials)
				.set({ revokedAt: sql`now()` })
				.where(eq(partnerCredentials.id, current.id));
		}
		if (change.event === "revoked") {
			await tx
				.delete(partnerWebhooks)
				.where(eq(partnerWebhooks.partnerId, partnerId));
		}
		if ("credential" in change) {
			await tx
				.insert(partnerCredentials)
				.values({ ...change.credential.record, partnerId });
		}
		await tx.insert(partnerAudit).values({
			applicationId: partner.applicationId,
			actorId,
			event: change.event,
			credentialId:
				"credential" in change ? change.credential.record.id : current?.id,
			previousCredentialId: change.event === "rotated" ? current?.id : null,
		});
		return true;
	});
}

export async function lockPartnerSubmissionAccess(
	tx: Transaction,
	partnerId: string,
) {
	const [partner] = await tx
		.select({ id: partners.id })
		.from(partners)
		.where(eq(partners.id, partnerId))
		.for("no key update");
	if (!partner) return false;

	const [credential] = await tx
		.select({ id: partnerCredentials.id })
		.from(partnerCredentials)
		.innerJoin(partners, eq(partners.id, partnerCredentials.partnerId))
		.innerJoin(
			partnerApplications,
			eq(partnerApplications.id, partners.applicationId),
		)
		.where(
			and(
				eq(partnerCredentials.partnerId, partnerId),
				eq(partnerApplications.status, "approved"),
				isNull(partnerCredentials.revokedAt),
				gt(partnerCredentials.expiresAt, sql`clock_timestamp()`),
				arrayContains(partnerCredentials.scopes, [submissionScope]),
			),
		);
	return Boolean(credential);
}

export function authenticatePartner(authorization: string | null) {
	return checkCredential(authorization, async (digest) => {
		const [credential] = await db
			.select({
				partnerId: partnerCredentials.partnerId,
				scopes: partnerCredentials.scopes,
				expiresAt: partnerCredentials.expiresAt,
				revokedAt: partnerCredentials.revokedAt,
			})
			.from(partnerCredentials)
			.innerJoin(partners, eq(partners.id, partnerCredentials.partnerId))
			.innerJoin(
				partnerApplications,
				eq(partnerApplications.id, partners.applicationId),
			)
			.where(
				and(
					eq(partnerCredentials.digest, digest),
					eq(partnerApplications.status, "approved"),
					gt(partnerCredentials.expiresAt, sql`now()`),
					isNull(partnerCredentials.revokedAt),
				),
			);
		return credential;
	});
}

export function listPartnerApplications(offset: number) {
	return db
		.select({
			id: partnerApplications.id,
			organization: partnerApplications.organization,
			app: partnerApplications.app,
			website: partnerApplications.website,
			email: partnerApplications.email,
			applicantEmail: users.email,
			useCase: partnerApplications.useCase,
			monthlyVolume: partnerApplications.monthlyVolume,
			scopes: partnerApplications.scopes,
			approvedScopes: partners.approvedScopes,
			status: partnerApplications.status,
			verifiedAt: partnerApplications.verifiedAt,
			partnerId: partners.id,
			credentialId: partnerCredentials.id,
			expiresAt: partnerCredentials.expiresAt,
		})
		.from(partnerApplications)
		.leftJoin(users, eq(users.id, partnerApplications.applicantUserId))
		.leftJoin(partners, eq(partners.applicationId, partnerApplications.id))
		.leftJoin(
			partnerCredentials,
			and(
				eq(partnerCredentials.partnerId, partners.id),
				isNull(partnerCredentials.revokedAt),
			),
		)
		.where(
			inArray(partnerApplications.status, ["pending", "approved", "rejected"]),
		)
		.orderBy(
			sql`CASE WHEN ${partnerApplications.status} = 'pending' THEN 0 ELSE 1 END`,
			desc(partnerApplications.verifiedAt),
			desc(partnerApplications.id),
		)
		.limit(26)
		.offset(offset);
}
