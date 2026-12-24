import { expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { GET as getSubmission } from "@/app/api/partners/submissions/[id]/route";
import { db } from "@/db";
import {
	institutions,
	partnerApplications,
	partnerCredentials,
	partnerRateLimits,
	partnerWebhookEvents,
	partnerWebhooks,
	partners,
} from "@/db/schema";
import { createCredential } from "./credentials";
import {
	deliverDuePartnerWebhooks,
	resendPartnerWebhook,
} from "./webhook-delivery";

const enabled = process.env.PARTNER_WEBHOOK_LOCAL_TESTS === "true";
if (
	enabled &&
	!["127.0.0.1", "localhost"].includes(
		new URL(process.env.DATABASE_URL).hostname,
	)
)
	throw new Error("Webhook tests require a disposable loopback database");
const localTest = enabled ? test : test.skip;
const master = Buffer.alloc(32, 1).toString("hex");

localTest(
	"outbox is atomic, partner-scoped and private; workers serialize attempts, retry and resend",
	async () => {
		const [application] = await db
			.insert(partnerApplications)
			.values({
				organization: "Fixture",
				app: "Fixture",
				website: "https://partner.example.test",
				email: "fixture@example.test",
				useCase: "Fixture",
				monthlyVolume: 1,
				scopes: ["submissions:create"],
				dedupe: randomUUID(),
				status: "approved",
				challengeExpiresAt: new Date(),
			})
			.returning({ id: partnerApplications.id });
		const [partner] = await db
			.insert(partners)
			.values({
				applicationId: application.id,
				approvedScopes: ["submissions:create"],
			})
			.returning({ id: partners.id });
		const config = {
			partnerId: partner.id,
			endpointId: randomUUID(),
			secretSeed: randomUUID(),
			url: "https://partner.example.test/reviews",
		};
		await db.insert(partnerWebhooks).values(config);
		const [own, other] = await db
			.insert(institutions)
			.values([
				{
					name: "Own",
					slug: randomUUID(),
					category: "masjid",
					state: "Selangor",
					city: "Shah Alam",
					onboardedPartnerId: partner.id,
				},
				{
					name: "Other",
					slug: randomUUID(),
					category: "masjid",
					state: "Selangor",
					city: "Shah Alam",
				},
			])
			.returning();
		const events = () =>
			db
				.select()
				.from(partnerWebhookEvents)
				.where(eq(partnerWebhookEvents.partnerId, partner.id));
		try {
			const credential = createCredential(
				["submissions:create"],
				"1",
				new Date(),
			);
			await db
				.insert(partnerCredentials)
				.values({ ...credential.record, partnerId: partner.id });
			const request = new Request("http://localhost", {
				headers: { Authorization: "Bearer " + credential.token },
			});
			const read = (id) =>
				getSubmission(request, { params: Promise.resolve({ id: String(id) }) });
			expect(await (await read(own.id)).json()).toEqual({
				id: own.id,
				status: "pending",
				reviewedAt: null,
			});
			for (const id of [other.id, 2147483647]) {
				const response = await read(id);
				expect(response.status).toBe(404);
				expect(await response.json()).toEqual({
					error: "Submission not found",
				});
			}

			await expect(
				db.transaction(async (tx) => {
					await tx
						.update(institutions)
						.set({ status: "approved" })
						.where(eq(institutions.id, own.id));
					throw new Error("rollback");
				}),
			).rejects.toThrow("rollback");
			await db
				.update(institutions)
				.set({ status: "approved" })
				.where(eq(institutions.id, other.id));
			await db
				.update(institutions)
				.set({ status: "pending", adminNotes: "private" })
				.where(eq(institutions.id, own.id));
			expect(await events()).toHaveLength(0);

			const reviewedAt = new Date("2026-12-24T12:00:00.000Z");
			await db
				.update(institutions)
				.set({ status: "approved", reviewedAt })
				.where(eq(institutions.id, own.id));
			const [event] = await events();
			const calls = [];
			const options = {
				institutionIds: [own.id],
				master,
				send: async (url, body, secret) => {
					calls.push({ url, body: JSON.parse(body), secret });
					return 503;
				},
			};
			await Promise.all([
				deliverDuePartnerWebhooks(options),
				deliverDuePartnerWebhooks(options),
			]);
			expect(calls).toHaveLength(1);
			expect(calls[0].body).toEqual({
				id: event.id,
				event: "institution.approved",
				institutionId: own.id,
				status: "approved",
				reviewedAt: reviewedAt.toISOString(),
				url: "https://sedekah.je/masjid/" + own.slug,
			});

			for (let attempt = 1; attempt <= 5; attempt++) {
				const [current] = await events();
				expect(current.attempts).toBe(attempt);
				expect(current.lastHttpStatus).toBe(503);
				if (attempt === 5) {
					expect(current.deliveryStatus).toBe("failed");
					break;
				}
				expect(
					current.nextAttemptAt.getTime() - current.lastAttemptAt.getTime(),
				).toBeGreaterThanOrEqual(60_000 * 2 ** (attempt - 1) - 1000);
				await db
					.update(partnerWebhookEvents)
					.set({ nextAttemptAt: new Date(0) })
					.where(eq(partnerWebhookEvents.id, event.id));
				await deliverDuePartnerWebhooks(options);
			}
			expect(await resendPartnerWebhook(randomUUID(), event.id)).toBe(false);
			expect(await resendPartnerWebhook(partner.id, event.id)).toBe(true);
			await deliverDuePartnerWebhooks({ ...options, send: async () => 204 });
			expect((await events())[0].deliveryStatus).toBe("delivered");

			await db
				.update(institutions)
				.set({ status: "rejected", reviewedAt })
				.where(eq(institutions.id, own.id));
			await db
				.update(institutions)
				.set({ status: "pending", reviewedAt: null })
				.where(eq(institutions.id, own.id));
			await deliverDuePartnerWebhooks(options);
			expect(
				calls
					.slice(-2)
					.map(({ body }) => body.event)
					.sort((a, b) => a.localeCompare(b)),
			).toEqual(["institution.pending", "institution.rejected"]);
			for (const { body } of calls.slice(-2))
				expect(body).not.toHaveProperty("url");
			const pending = (await events()).find((row) => row.status === "pending");
			await db
				.update(partnerWebhookEvents)
				.set({
					claimId: randomUUID(),
					attempts: 4,
					nextAttemptAt: new Date(0),
				})
				.where(eq(partnerWebhookEvents.id, pending.id));
			const recovered = [];
			await deliverDuePartnerWebhooks({
				...options,
				eventId: pending.id,
				limit: 1,
				send: async (_url, body) => {
					recovered.push(JSON.parse(body).id);
					return 204;
				},
			});
			expect(recovered).toEqual([pending.id]);
			expect(
				(await events()).find((row) => row.id === pending.id),
			).toMatchObject({
				attempts: 5,
				claimId: null,
				deliveryStatus: "delivered",
			});

			await db
				.delete(partnerWebhooks)
				.where(eq(partnerWebhooks.partnerId, partner.id));
			expect(await resendPartnerWebhook(partner.id, event.id)).toBe(false);
			const rejected = (await events()).find(
				(row) => row.status === "rejected",
			);
			await db
				.update(partnerWebhookEvents)
				.set({ nextAttemptAt: new Date(0) })
				.where(eq(partnerWebhookEvents.id, rejected.id));
			const callsBeforeClear = calls.length;
			await deliverDuePartnerWebhooks(options);
			expect(calls).toHaveLength(callsBeforeClear);
			expect(
				(await events()).find((row) => row.id === rejected.id).deliveryStatus,
			).toBe("cancelled");

			const batchConfig = { ...config, endpointId: randomUUID() };
			await db.insert(partnerWebhooks).values(batchConfig);
			const batchIds = Array.from(
				{ length: 32 },
				(_, offset) => own.id + 100 + offset,
			);
			await db.insert(partnerWebhookEvents).values(
				batchIds.map((institutionId) => ({
					partnerId: partner.id,
					endpointId: batchConfig.endpointId,
					institutionId,
					status: "approved",
					category: "masjid",
					slug: own.slug,
				})),
			);
			let sent = 0;
			let activeSends = 0;
			let peak = 0;
			const started = Promise.withResolvers();
			const release = Promise.withResolvers();
			const batch = deliverDuePartnerWebhooks({
				...options,
				institutionIds: batchIds,
				limit: batchIds.length,
				send: async () => {
					activeSends++;
					peak = Math.max(peak, activeSends);
					if (++sent === 4) started.resolve();
					await release.promise;
					activeSends--;
					return 204;
				},
			});
			try {
				await started.promise;
				const [connections] = await db.execute(sql`
					select count(*)::int as waiting from pg_stat_activity
					where application_name = 'sedekahje_app' and state = 'idle in transaction'
				`);
				expect(connections.waiting).toBe(0);
			} finally {
				release.resolve();
				await batch;
			}
			expect(sent).toBe(batchIds.length);
			expect(peak).toBe(4);
		} finally {
			await db
				.delete(partnerWebhookEvents)
				.where(eq(partnerWebhookEvents.partnerId, partner.id));
			await db
				.delete(partnerWebhooks)
				.where(eq(partnerWebhooks.partnerId, partner.id));
			for (const row of [own, other])
				await db.delete(institutions).where(eq(institutions.id, row.id));
			await db
				.delete(partnerCredentials)
				.where(eq(partnerCredentials.partnerId, partner.id));
			await db
				.delete(partnerRateLimits)
				.where(eq(partnerRateLimits.bucket, "submission-status:" + partner.id));
			await db.delete(partners).where(eq(partners.id, partner.id));
			await db
				.delete(partnerApplications)
				.where(eq(partnerApplications.id, application.id));
		}
	},
);
