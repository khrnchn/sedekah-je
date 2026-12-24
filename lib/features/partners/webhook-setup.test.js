import { expect, test } from "bun:test";
import { partnerWebhookSetupPrompt } from "./webhook-setup";

test("the partner can implement and test the integration from the setup prompt alone", () => {
	const prompt = partnerWebhookSetupPrompt("Jejak Masjid");
	for (const text of [
		"Jejak Masjid",
		"/api/institutions/submit",
		"/api/partners/submissions/",
		"Authorization: Bearer",
		"submissions:create",
		"401",
		"403",
		"404",
		"429",
		"503",
		"X-Sedekah-Timestamp",
		"X-Sedekah-Signature",
		"institution.approved",
		"institution.pending",
		"institution.rejected",
		"institutionId",
		"reviewedAt",
		"raw body",
		"300",
		"timingSafeEqual",
		"2xx",
		"4 seconds",
		"out of order",
		"PARTNER_API_KEY",
		"WEBHOOK_SIGNING_SECRET",
		"agent chat",
		"never commit",
		"Tests to write",
		"one webhook URL",
		"new signing secret",
	])
		expect(prompt).toContain(text);
	expect(prompt).not.toMatch(/—|sj_partner_[\w-]{43}/);
	expect(prompt.trim().split("\n").at(-1)).toContain(
		"staging and production webhook URLs",
	);
});
