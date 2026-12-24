import { randomUUID } from "node:crypto";
import {
	and,
	asc,
	eq,
	exists,
	gt,
	inArray,
	lt,
	lte,
	ne,
	sql,
} from "drizzle-orm";
import { db } from "@/db";
import { partnerWebhookEvents as events, partnerWebhooks } from "@/db/partners";
import { normalizeInstitutionCategory } from "@/lib/institution-categories";
import { lockPartnerSubmissionAccess } from "./store";
import { deriveWebhookSecret, sendWebhook } from "./webhook-http";

const maxAttempts = 5;

export async function deliverDuePartnerWebhooks({
	institutionIds,
	eventId,
	master = process.env.PARTNER_WEBHOOK_MASTER_KEY,
	send = sendWebhook,
	limit = 20,
}: {
	institutionIds?: number[];
	eventId?: string;
	master?: string;
	send?: typeof sendWebhook;
	limit?: number;
} = {}) {
	if (
		!master ||
		!/^[0-9a-fA-F]{64}$/.test(master) ||
		institutionIds?.length === 0
	)
		return;

	await Promise.all(
		Array.from({ length: 4 }, async (_, lane) => {
			for (let index = lane; index < limit; index += 4) {
				const event = await db.transaction(async (tx) => {
					const [due] = await tx
						.select()
						.from(events)
						.where(
							and(
								eq(events.deliveryStatus, "queued"),
								lte(events.nextAttemptAt, sql`now()`),
								institutionIds
									? inArray(events.institutionId, institutionIds)
									: undefined,
								eventId ? eq(events.id, eventId) : undefined,
							),
						)
						.orderBy(asc(events.nextAttemptAt), asc(events.id))
						.limit(1)
						.for("update", { skipLocked: true });
					if (!due) return null;

					if (due.attempts >= maxAttempts) {
						await tx
							.update(events)
							.set({
								deliveryStatus: "failed",
								claimId: null,
								finishedAt: sql`now()`,
							})
							.where(eq(events.id, due.id));
						return { claimId: null, id: due.id };
					}

					// Commit the attempt before sending so a crash consumes it and a later worker can recover.
					const [claimed] = await tx
						.update(events)
						.set({
							attempts: due.attempts + 1,
							claimId: randomUUID(),
							lastAttemptAt: sql`now()`,
							lastHttpStatus: null,
							nextAttemptAt: sql`now() + interval '30 seconds'`,
						})
						.where(eq(events.id, due.id))
						.returning();
					return claimed;
				});
				if (!event) break;
				if (!event.claimId) continue;

				const claim = and(
					eq(events.id, event.id),
					eq(events.claimId, event.claimId),
				);
				const [endpoint] = await db
					.select({
						url: partnerWebhooks.url,
						seed: partnerWebhooks.secretSeed,
					})
					.from(events)
					.innerJoin(
						partnerWebhooks,
						and(
							eq(partnerWebhooks.partnerId, events.partnerId),
							eq(partnerWebhooks.endpointId, events.endpointId),
						),
					)
					.where(
						and(
							claim,
							gt(
								events.nextAttemptAt,
								sql`clock_timestamp() + interval '4 seconds'`,
							),
						),
					);
				if (!endpoint) continue;

				const body = JSON.stringify({
					id: event.id,
					event: `institution.${event.status}`,
					institutionId: event.institutionId,
					status: event.status,
					reviewedAt: event.reviewedAt,
					...(event.status === "approved" && {
						url: `https://sedekah.je/${normalizeInstitutionCategory(event.category)}/${event.slug}`,
					}),
				});
				const secret = deriveWebhookSecret(
					master,
					event.partnerId,
					endpoint.seed,
				);
				const status = await send(endpoint.url, body, secret).catch(() => null);
				const delivered = status !== null && status >= 200 && status < 300;
				const exhausted = event.attempts >= maxAttempts;
				await db
					.update(events)
					.set({
						claimId: null,
						deliveryStatus: delivered
							? "delivered"
							: exhausted
								? "failed"
								: "queued",
						finishedAt: delivered || exhausted ? sql`now()` : null,
						lastHttpStatus: status,
						nextAttemptAt: sql`now() + ${60 * 2 ** (event.attempts - 1)} * interval '1 second'`,
					})
					.where(claim);
			}
		}),
	);
}

export async function resendPartnerWebhook(partnerId: string, eventId: string) {
	return db.transaction(async (tx) => {
		if (!(await lockPartnerSubmissionAccess(tx, partnerId))) return false;
		const [queued] = await tx
			.update(events)
			.set({
				deliveryStatus: "queued",
				attempts: 0,
				lastAttemptAt: null,
				lastHttpStatus: null,
				finishedAt: null,
				nextAttemptAt: sql`now()`,
			})
			.where(
				and(
					eq(events.partnerId, partnerId),
					eq(events.id, eventId),
					inArray(events.deliveryStatus, ["failed", "delivered"]),
					exists(
						db
							.select({ id: partnerWebhooks.partnerId })
							.from(partnerWebhooks)
							.where(
								and(
									eq(partnerWebhooks.partnerId, events.partnerId),
									eq(partnerWebhooks.endpointId, events.endpointId),
								),
							),
					),
				),
			)
			.returning({ id: events.id });
		return Boolean(queued);
	});
}

export async function prunePartnerWebhookHistory() {
	await db
		.delete(events)
		.where(
			and(
				ne(events.deliveryStatus, "queued"),
				lt(events.finishedAt, sql`now() - interval '90 days'`),
			),
		);
}
