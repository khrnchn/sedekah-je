import { after } from "next/server";
import { deliverDuePartnerWebhooks } from "./webhook-delivery";

export function schedulePartnerWebhooks(
	options: Parameters<typeof deliverDuePartnerWebhooks>[0],
) {
	if (!process.env.PARTNER_WEBHOOK_MASTER_KEY) return;
	try {
		after(async () => {
			try {
				await deliverDuePartnerWebhooks(options);
			} catch {
				console.error("[partner webhook] Outbox processing failed");
			}
		});
	} catch {
		// The scheduled drain handles callers without a Next.js request context.
	}
}
