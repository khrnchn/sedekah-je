import { randomUUID } from "node:crypto";
import { and, asc, eq, inArray, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import {
	approvalEmailEvents,
	bankAccountApprovalEmails,
	bankAccounts,
	institutions,
	users,
} from "@/db/schema";
import { buildInstitutionApproveLink } from "@/lib/email/approval-link";
import type { ApprovalSendResult } from "@/lib/email/approval-result";
import { sendEventTemplate } from "@/lib/email/institution-template";
import { normalizeInstitutionCategory } from "@/lib/institution-categories";

const emails = bankAccountApprovalEmails;
const confirmedFailure = (error: string): ApprovalSendResult => ({
	ok: false,
	certainty: "rejected",
	error,
});

export async function sendBankAccountApprovalEmail(
	bankAccountId: number,
	expected: { status: "pending" } | { token: string },
	send = sendEventTemplate,
) {
	const token = randomUUID();
	const attempt = await db
		.update(emails)
		.set({
			status: "sending",
			attemptToken: token,
			attemptedAt: new Date(),
			lastError: null,
			updatedAt: new Date(),
		})
		.where(
			and(
				eq(emails.bankAccountId, bankAccountId),
				"token" in expected
					? and(
							inArray(emails.status, ["failed", "unknown"]),
							eq(emails.attemptToken, expected.token),
						)
					: eq(emails.status, "pending"),
			),
		)
		.returning({ id: emails.bankAccountId });
	if (!attempt.length) return null;

	const result = await db
		.transaction(async (tx) => {
			// Keep these approvals valid until the provider request has finished.
			const [row] = await tx
				.select({
					institutionName: institutions.name,
					category: institutions.category,
					slug: institutions.slug,
					submitterEmail: users.email,
					submitterName: users.name,
				})
				.from(bankAccounts)
				.innerJoin(
					institutions,
					eq(institutions.id, bankAccounts.institutionId),
				)
				.leftJoin(users, eq(users.id, bankAccounts.submittedBy))
				.where(
					and(
						eq(bankAccounts.id, bankAccountId),
						eq(bankAccounts.status, "approved"),
						eq(institutions.status, "approved"),
					),
				)
				.for("share", { of: [bankAccounts, institutions] });
			if (!row)
				return confirmedFailure(
					"Akaun bank atau institusi tidak lagi diluluskan.",
				);
			if (!row.submitterEmail)
				return confirmedFailure("Alamat e-mel penghantar tidak tersedia.");
			return send(
				{
					event: "bank_account_approved",
					recipientEmail: row.submitterEmail,
					recipientName: row.submitterName,
					personalization: {
						institutionName: row.institutionName,
						institutionLink: buildInstitutionApproveLink(
							normalizeInstitutionCategory(row.category),
							row.slug,
						),
					},
				},
				tx,
			);
		})
		.catch((): ApprovalSendResult => ({
			ok: false,
			certainty: "unknown",
			error:
				"Hasil penghantaran tidak dapat disahkan. Semak aktiviti MailerSend.",
		}));

	const scope = and(
		eq(emails.bankAccountId, bankAccountId),
		eq(emails.attemptToken, token),
	);
	await db.transaction(async (tx) => {
		if (!result.ok) {
			await tx
				.update(emails)
				.set({
					status: result.certainty === "rejected" ? "failed" : "unknown",
					lastError: result.error,
					updatedAt: new Date(),
				})
				.where(scope);
			return;
		}
		await tx.execute(
			sql`select pg_advisory_xact_lock(hashtext(${result.messageId}))`,
		);
		const [event] = await tx
			.select()
			.from(approvalEmailEvents)
			.where(eq(approvalEmailEvents.messageId, result.messageId));
		await tx
			.update(emails)
			.set({
				status: event?.status ?? "accepted",
				messageId: result.messageId,
				updatedAt: new Date(),
			})
			.where(scope);
	});
	return result;
}

export async function drainPendingBankApprovalEmails(send = sendEventTemplate) {
	// An interrupted attempt leaves its row "sending"; mark it retryable once the
	// provider timeout has certainly passed.
	await db
		.update(emails)
		.set({
			status: "unknown",
			lastError:
				"The previous attempt was interrupted before its outcome was confirmed.",
			updatedAt: new Date(),
		})
		.where(
			and(
				eq(emails.status, "sending"),
				lt(emails.attemptedAt, sql`now() - interval '2 minutes'`),
			),
		);
	const pending = await db
		.select({ id: emails.bankAccountId })
		.from(emails)
		.where(eq(emails.status, "pending"))
		.orderBy(asc(emails.bankAccountId))
		.limit(10);
	await Promise.all(
		pending.map(async ({ id }) => {
			try {
				await sendBankAccountApprovalEmail(id, { status: "pending" }, send);
			} catch {
				console.error("[bank account email] Processing failed", {
					bankAccountId: id,
				});
			}
		}),
	);
}
