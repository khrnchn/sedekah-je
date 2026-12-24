import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

test("migration enables RLS and captures institution transitions transactionally", () => {
	const migration = readFileSync(new URL("../0024_partner_webhooks.sql", import.meta.url), "utf8");
	for (const name of ["partner_webhooks", "partner_webhook_events"])
		expect(migration).toContain(`ALTER TABLE "${name}" ENABLE ROW LEVEL SECURITY`);
	expect(migration).toContain("AFTER UPDATE OF status ON public.institutions");
	expect(migration).toContain("OLD.status IS DISTINCT FROM NEW.status");
});
