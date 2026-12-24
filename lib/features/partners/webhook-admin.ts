import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { partnerWebhooks } from "@/db/partners";
import type { CredentialResult } from "./credential-reveal";
import { lockAdmin, lockPartnerSubmissionAccess } from "./store";
import { deriveWebhookSecret, resolveWebhookTarget } from "./webhook-http";

export async function updatePartnerWebhook(
	actorId: string,
	{
		partnerId,
		endpointId,
		event,
		url,
	}: {
		partnerId: string;
		endpointId?: string;
		event: "save" | "clear" | "rotate";
		url: string;
	},
	master = process.env.PARTNER_WEBHOOK_MASTER_KEY,
): Promise<CredentialResult> {
	let destination: string | undefined;
	if (event === "save") {
		try {
			destination = (await resolveWebhookTarget(url)).url.href;
		} catch {
			return {
				message:
					"Enter a public HTTPS URL on port 443 without credentials or a fragment.",
			};
		}
	}

	const changed = {
		message: "Webhook settings changed. Refresh and try again.",
	};
	return db.transaction(async (tx) => {
		if (!(await lockAdmin(tx, actorId)))
			return { message: "Admin access required." };
		const hasSubmissionAccess = await lockPartnerSubmissionAccess(
			tx,
			partnerId,
		);
		if (event !== "clear" && !hasSubmissionAccess)
			return { message: "An active submissions:create key is required." };
		const current =
			endpointId &&
			and(
				eq(partnerWebhooks.partnerId, partnerId),
				eq(partnerWebhooks.endpointId, endpointId),
			);
		if (event === "clear") {
			if (!current) return changed;
			const [deleted] = await tx
				.delete(partnerWebhooks)
				.where(current)
				.returning({ id: partnerWebhooks.partnerId });
			return deleted ? { message: "Webhook cleared." } : changed;
		}

		const [stored] = current
			? await tx
					.select({ url: partnerWebhooks.url })
					.from(partnerWebhooks)
					.where(current)
			: [];
		if ((current || event === "rotate") && !stored) return changed;
		if (destination && stored?.url === destination)
			return { message: "Webhook URL is already saved." };
		const secretSeed = randomUUID();
		let token: string;
		try {
			token = deriveWebhookSecret(master, partnerId, secretSeed);
		} catch {
			return { message: "Webhook signing is unavailable." };
		}
		const [updated] = current
			? await tx
					.update(partnerWebhooks)
					.set({
						secretSeed,
						...(destination && { url: destination, endpointId: randomUUID() }),
					})
					.where(current)
					.returning({ id: partnerWebhooks.partnerId })
			: await tx
					.insert(partnerWebhooks)
					.values({
						partnerId,
						endpointId: randomUUID(),
						url: destination!,
						secretSeed,
					})
					.onConflictDoNothing()
					.returning({ id: partnerWebhooks.partnerId });
		return updated
			? {
					message: "Copy this signing secret now. It is shown only once.",
					token,
				}
			: changed;
	});
}
