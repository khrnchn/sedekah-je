import { expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import {
	institutions,
	partnerApplications,
	partnerAudit,
	partnerCredentials,
	partnerWebhookEvents,
	partnerWebhooks,
	partners,
	users,
} from "@/db/schema";
import { createCredential } from "./credentials";
import { changePartnerCredential } from "./store";
import { updatePartnerWebhook } from "./webhook-admin";
import {
	prunePartnerWebhookHistory,
	resendPartnerWebhook,
} from "./webhook-delivery";

const enabled = process.env.PARTNER_WEBHOOK_LOCAL_TESTS === "true";
if (
	enabled &&
	!["localhost", "127.0.0.1"].includes(
		new URL(process.env.DATABASE_URL).hostname,
	)
)
	throw new Error("Webhook tests require disposable loopback Postgres");
const localTest = enabled ? test : test.skip;

localTest(
	"active submission credentials govern webhook settings, cancellations and retention",
	async () => {
		const actorId = randomUUID();
		const partnerId = randomUUID();
		const applicationId = randomUUID();
		const active = createCredential(["submissions:create"], "1", new Date());
		const rotated = createCredential(["submissions:create"], "1", new Date());
		const master = Buffer.alloc(32, 7).toString("hex");
		await db.insert(users).values({
			id: actorId,
			email: actorId + "@example.test",
			name: "Fixture admin",
			role: "admin",
		});
		await db.insert(partnerApplications).values({
			id: applicationId,
			organization: "Fixture",
			app: "Fixture",
			website: "https://example.test",
			email: "fixture@example.test",
			useCase: "Fixture",
			monthlyVolume: 1,
			scopes: ["submissions:create"],
			dedupe: applicationId,
			status: "approved",
			challengeExpiresAt: new Date(),
		});
		await db.insert(partners).values({
			id: partnerId,
			applicationId,
			approvedScopes: ["submissions:create"],
		});
		const [institution] = await db
			.insert(institutions)
			.values({
				name: "Fixture",
				slug: partnerId,
				category: "masjid",
				state: "Selangor",
				city: "Shah Alam",
				onboardedPartnerId: partnerId,
			})
			.returning();
		const settings = async () =>
			(
				await db
					.select()
					.from(partnerWebhooks)
					.where(eq(partnerWebhooks.partnerId, partnerId))
			)[0];
		const setStatus = (status) =>
			db
				.update(institutions)
				.set({ status })
				.where(eq(institutions.id, institution.id));
		const events = () =>
			db
				.select()
				.from(partnerWebhookEvents)
				.where(eq(partnerWebhookEvents.partnerId, partnerId));
		const save = (url, endpointId) =>
			updatePartnerWebhook(
				actorId,
				{ partnerId, event: "save", url, endpointId },
				master,
			);
		try {
			expect(await save("https://93.184.216.34", undefined)).toMatchObject({
				message: expect.stringContaining("active"),
			});
			await db.insert(partnerCredentials).values({
				...active.record,
				scopes: ["institutions:catalog:read"],
				partnerId,
			});
			expect(await save("https://93.184.216.34", undefined)).toMatchObject({
				message: expect.stringContaining("active"),
			});
			await db
				.update(partnerCredentials)
				.set({ scopes: ["submissions:create"], expiresAt: new Date(0) })
				.where(eq(partnerCredentials.id, active.record.id));
			expect(await save("https://93.184.216.34", undefined)).toMatchObject({
				message: expect.stringContaining("active"),
			});
			await db
				.update(partnerCredentials)
				.set({ expiresAt: active.record.expiresAt })
				.where(eq(partnerCredentials.id, active.record.id));

			expect(
				(await save("https://127.0.0.1", undefined)).token,
			).toBeUndefined();
			const first = await save("https://93.184.216.34/first", undefined);
			expect(Boolean(first.token)).toBe(true);
			const original = await settings();
			await setStatus("approved");

			expect(
				await changePartnerCredential(actorId, partnerId, {
					event: "rotated",
					credentialId: active.record.id,
					credential: rotated,
				}),
			).toBe(true);
			expect((await settings()).endpointId).toBe(original.endpointId);
			const rotation = await updatePartnerWebhook(
				actorId,
				{
					partnerId,
					endpointId: original.endpointId,
					event: "rotate",
					url: "",
				},
				master,
			);
			expect(Boolean(rotation.token && rotation.token !== first.token)).toBe(
				true,
			);
			expect((await settings()).endpointId).toBe(original.endpointId);

			const replacement = await save(
				"https://93.184.216.34/second",
				original.endpointId,
			);
			expect(
				Boolean(replacement.token && replacement.token !== rotation.token),
			).toBe(true);
			const [firstEvent] = await events();
			expect(firstEvent.deliveryStatus).toBe("cancelled");
			const second = await settings();
			expect(second.endpointId).not.toBe(original.endpointId);
			await setStatus("pending");
			expect(
				(
					await updatePartnerWebhook(
						actorId,
						{
							partnerId,
							endpointId: second.endpointId,
							event: "clear",
							url: "",
						},
						master,
					)
				).message,
			).toBe("Webhook cleared.");
			expect(await settings()).toBeUndefined();
			expect(
				(await events()).every((event) => event.deliveryStatus === "cancelled"),
			).toBe(true);

			expect(
				Boolean((await save("https://93.184.216.34/third", undefined)).token),
			).toBe(true);
			await setStatus("rejected");
			const current = (await events()).find(
				(event) => event.status === "rejected",
			);
			await db
				.update(partnerWebhookEvents)
				.set({ deliveryStatus: "delivered", finishedAt: new Date() })
				.where(eq(partnerWebhookEvents.id, current.id));
			await db
				.update(partnerCredentials)
				.set({ expiresAt: new Date(0) })
				.where(eq(partnerCredentials.id, rotated.record.id));
			expect(await resendPartnerWebhook(partnerId, current.id)).toBe(false);
			expect(
				await updatePartnerWebhook(
					actorId,
					{
						partnerId,
						endpointId: (await settings()).endpointId,
						event: "rotate",
						url: "",
					},
					master,
				),
			).toMatchObject({ message: expect.stringContaining("active") });
			await db
				.update(partnerCredentials)
				.set({ expiresAt: rotated.record.expiresAt })
				.where(eq(partnerCredentials.id, rotated.record.id));
			expect(await resendPartnerWebhook(partnerId, current.id)).toBe(true);

			const old = new Date(Date.now() - 91 * 86400_000);
			await db
				.update(partnerWebhookEvents)
				.set({ finishedAt: old, createdAt: old })
				.where(eq(partnerWebhookEvents.id, firstEvent.id));
			await db
				.update(partnerWebhookEvents)
				.set({ createdAt: old })
				.where(eq(partnerWebhookEvents.id, current.id));
			await prunePartnerWebhookHistory();
			expect((await events()).some((event) => event.id === firstEvent.id)).toBe(
				false,
			);
			expect((await events()).some((event) => event.id === current.id)).toBe(
				true,
			);

			expect(
				await changePartnerCredential(actorId, partnerId, {
					event: "revoked",
					credentialId: rotated.record.id,
				}),
			).toBe(true);
			expect(await settings()).toBeUndefined();
			expect(
				(await events()).find((event) => event.id === current.id)
					.deliveryStatus,
			).toBe("cancelled");
			await setStatus("approved");
			expect(await events()).toHaveLength(2);
			expect(await resendPartnerWebhook(partnerId, current.id)).toBe(false);
		} finally {
			await db
				.delete(partnerWebhookEvents)
				.where(eq(partnerWebhookEvents.partnerId, partnerId));
			await db
				.delete(partnerWebhooks)
				.where(eq(partnerWebhooks.partnerId, partnerId));
			await db.delete(institutions).where(eq(institutions.id, institution.id));
			await db
				.delete(partnerAudit)
				.where(eq(partnerAudit.applicationId, applicationId));
			await db
				.delete(partnerCredentials)
				.where(eq(partnerCredentials.partnerId, partnerId));
			await db.delete(partners).where(eq(partners.id, partnerId));
			await db
				.delete(partnerApplications)
				.where(eq(partnerApplications.id, applicationId));
			await db.delete(users).where(eq(users.id, actorId));
		}
	},
);
