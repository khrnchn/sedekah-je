import {
	deliverDuePartnerWebhooks,
	prunePartnerWebhookHistory,
} from "@/lib/features/partners/webhook-delivery";

async function main() {
	try {
		if (!/^[0-9a-fA-F]{64}$/.test(process.env.PARTNER_WEBHOOK_MASTER_KEY ?? ""))
			throw new Error("Missing signing configuration");
		await prunePartnerWebhookHistory();
		await deliverDuePartnerWebhooks({ limit: 100 });
		process.exit(0);
	} catch {
		console.error("[partner webhook] Outbox processing failed");
		process.exit(1);
	}
}

void main();
