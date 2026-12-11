import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { eq } from "drizzle-orm";
import { POST as webhook } from "@/app/api/integrations/mailersend/webhook/route";
import { db } from "@/db";
import {
	approvalEmailEvents,
	bankAccountApprovalEmails,
	bankAccounts,
	institutions,
	users,
} from "@/db/schema";
import { env } from "@/env";
import type { ApprovalSendResult } from "@/lib/email/approval-result";
import {
	drainPendingBankApprovalEmails,
	sendBankAccountApprovalEmail,
} from "@/lib/email/bank-account-approval";
import { approvePendingBankAccount } from "@/lib/features/bank-account/review";

const enabled = process.env.BANK_APPROVAL_LOCAL_TESTS === "true";
if (
	enabled &&
	(!["localhost", "127.0.0.1"].includes(new URL(env.DATABASE_URL).hostname) ||
		env.MAILERSEND_WEBHOOK_SECRET !== "disposable-local-webhook-secret")
) {
	throw new Error(
		"Bank approval tests require a loopback database and the stub webhook secret.",
	);
}
const local = enabled ? test : test.skip;
const actor = randomUUID();
const institutionIds: number[] = [];
const messages: string[] = [];
const failure: ApprovalSendResult = {
	ok: false,
	certainty: "rejected",
	error: "Stubbed provider rejection",
};

async function seed(
	submitted = true,
	status: "pending" | "approved" = "pending",
) {
	await db
		.insert(users)
		.values({ id: actor, name: "Contributor", email: "bank-test@example.test" })
		.onConflictDoNothing();
	const [institution] = await db
		.insert(institutions)
		.values({
			name: "Bank Test Mosque",
			slug: randomUUID(),
			category: "masjid",
			state: "Selangor",
			city: "Shah Alam",
			status: "approved",
		})
		.returning();
	institutionIds.push(institution.id);
	const [bank] = await db
		.insert(bankAccounts)
		.values({
			institutionId: institution.id,
			bankId: "affin-bank",
			accountNumber: "1234567890",
			accountHolder: "Bank Test Mosque",
			evidenceUrl: "https://example.test",
			submittedBy: submitted ? actor : null,
			status,
		})
		.returning();
	return {
		bank,
		institution,
		approve: () =>
			approvePendingBankAccount(
				{
					id: bank.id,
					bankId: bank.bankId,
					accountNumber: bank.accountNumber,
					accountHolder: bank.accountHolder,
				},
				actor,
			),
	};
}

async function attempt(id: number) {
	const [row] = await db
		.select()
		.from(bankAccountApprovalEmails)
		.where(eq(bankAccountApprovalEmails.bankAccountId, id));
	return row;
}

async function status(id: number) {
	return (await attempt(id))?.status;
}
async function report(
	messageId: string,
	kind: "delivered" | "hard_bounced",
	occurredAt: Date,
) {
	const body = JSON.stringify({
		type: `activity.${kind}`,
		created_at: occurredAt.toISOString(),
		data: { message_id: messageId },
	});
	const signature = createHmac("sha256", "disposable-local-webhook-secret")
		.update(body)
		.digest("hex");
	const response = await webhook(
		new Request("http://localhost/api/integrations/mailersend/webhook", {
			method: "POST",
			headers: { signature },
			body,
		}),
	);
	assert.equal(response.status, 204);
}

after(async () => {
	if (!enabled) return;
	for (const id of institutionIds)
		await db.delete(institutions).where(eq(institutions.id, id));
	for (const id of messages)
		await db
			.delete(approvalEmailEvents)
			.where(eq(approvalEmailEvents.messageId, id));
	await db.delete(users).where(eq(users.id, actor));
});

void local(
	"concurrent approvals queue once; concurrent retries and webhook order preserve each delivery state",
	async () => {
		const { bank, institution, approve } = await seed();
		const results = await Promise.all([approve(), approve()]);
		assert.equal(results.filter((result) => result?.queued).length, 1);
		assert.equal(await status(bank.id), "pending");
		await sendBankAccountApprovalEmail(
			bank.id,
			{ status: "pending" },
			async () => failure,
		);
		assert.equal(await status(bank.id), "failed");
		const failed = await attempt(bank.id);
		assert.ok(failed?.attemptToken);
		const expected = { token: failed.attemptToken } as const;
		assert.deepEqual(
			await sendBankAccountApprovalEmail(
				bank.id,
				expected,
				async () => failure,
			),
			failure,
		);
		assert.equal(
			await sendBankAccountApprovalEmail(
				bank.id,
				expected,
				async () => failure,
			),
			null,
		);
		const latest = await attempt(bank.id);
		assert.ok(latest?.attemptToken);
		const nextRetry = { token: latest.attemptToken } as const;
		assert.equal(
			(
				await db.select().from(bankAccounts).where(eq(bankAccounts.id, bank.id))
			)[0].status,
			"approved",
		);
		const messageId = randomUUID();
		messages.push(messageId);
		let sends = 0;
		const send = async (params: {
			personalization: Record<string, string>;
		}): Promise<ApprovalSendResult> => {
			sends++;
			assert.equal(
				params.personalization.institutionLink,
				`https://sedekah.je/masjid/${institution.slug}`,
			);
			return { ok: true, messageId };
		};
		await Promise.all([
			sendBankAccountApprovalEmail(bank.id, nextRetry, send),
			sendBankAccountApprovalEmail(bank.id, nextRetry, send),
		]);
		assert.equal(sends, 1);
		assert.equal(await status(bank.id), "accepted");
		const date = new Date();
		await report(messageId, "delivered", date);
		assert.equal(await status(bank.id), "delivered");
		await report(messageId, "hard_bounced", new Date(date.getTime() - 1000));
		assert.equal(await status(bank.id), "delivered");
		assert.equal(
			await sendBankAccountApprovalEmail(bank.id, nextRetry, send),
			null,
		);
	},
);

void local(
	"early webhooks are applied and missing submitters, seeded and revoked approvals cannot send",
	async () => {
		const { bank, approve } = await seed();
		await approve();
		const messageId = randomUUID();
		messages.push(messageId);
		await sendBankAccountApprovalEmail(
			bank.id,
			{ status: "pending" },
			async () => {
				await report(messageId, "hard_bounced", new Date());
				return { ok: true, messageId };
			},
		);
		assert.equal(await status(bank.id), "bounced");

		const seeded = await seed(false);
		assert.equal((await seeded.approve())?.queued, false);
		assert.equal(await status(seeded.bank.id), undefined);
		const legacy = await seed(true, "approved");
		assert.equal(await legacy.approve(), null);
		assert.equal(await status(legacy.bank.id), undefined);

		const revoked = await seed();
		await revoked.approve();
		await db
			.update(institutions)
			.set({ status: "rejected" })
			.where(eq(institutions.id, revoked.institution.id));
		const missing = await seed();
		await missing.approve();
		await db
			.update(bankAccounts)
			.set({ submittedBy: null })
			.where(eq(bankAccounts.id, missing.bank.id));
		let sends = 0;
		const send = async () => {
			sends++;
			return failure;
		};
		await sendBankAccountApprovalEmail(
			revoked.bank.id,
			{ status: "pending" },
			send,
		);
		await sendBankAccountApprovalEmail(
			missing.bank.id,
			{ status: "pending" },
			send,
		);
		assert.equal(sends, 0);
		assert.equal(await status(revoked.bank.id), "failed");
		assert.equal(await status(missing.bank.id), "failed");
	},
);

void local(
	"queue drain recovers an approval committed before its after callback ran",
	async () => {
		const { bank, institution, approve } = await seed();
		assert.equal((await approve())?.queued, true);
		assert.equal(await status(bank.id), "pending");
		const messageId = randomUUID();
		messages.push(messageId);
		let sends = 0;
		const send = async ({
			personalization,
		}: {
			personalization: Record<string, string>;
		}): Promise<ApprovalSendResult> => {
			if (!personalization.institutionLink.endsWith(institution.slug))
				return failure;
			sends++;
			return { ok: true, messageId };
		};
		await Promise.all([
			drainPendingBankApprovalEmails(send),
			drainPendingBankApprovalEmails(send),
		]);
		assert.equal(await status(bank.id), "accepted");
		assert.equal(sends, 1);
	},
);

void local(
	"an interrupted attempt is reclaimed for an explicit retry",
	async () => {
		const { bank, approve } = await seed();
		assert.equal((await approve())?.queued, true);
		const token = randomUUID();
		await db
			.update(bankAccountApprovalEmails)
			.set({
				status: "sending",
				attemptToken: token,
				attemptedAt: new Date(Date.now() - 5 * 60_000),
			})
			.where(eq(bankAccountApprovalEmails.bankAccountId, bank.id));
		await drainPendingBankApprovalEmails(async () => failure);
		assert.equal(await status(bank.id), "unknown");
		const messageId = randomUUID();
		messages.push(messageId);
		let sends = 0;
		const send = async (): Promise<ApprovalSendResult> => {
			sends++;
			return { ok: true, messageId };
		};
		const result = await sendBankAccountApprovalEmail(bank.id, { token }, send);
		assert.equal(result?.ok, true);
		assert.equal(sends, 1);
		assert.equal(await status(bank.id), "accepted");
	},
);
