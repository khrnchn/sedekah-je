import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import snapshot from "../meta/0021_snapshot.json";

test("the partner migration snapshot preserves suggestions RLS from migration 0020", () => {
	const previousSql = readFileSync(new URL("../0020_suggestions.sql", import.meta.url), "utf8");
	const partnerSql = readFileSync(new URL("../0021_partner_platform.sql", import.meta.url), "utf8");
	expect(previousSql).toContain('ALTER TABLE "suggestions" ENABLE ROW LEVEL SECURITY');
	expect(partnerSql).not.toContain('"suggestions"');
	expect(snapshot.tables["public.suggestions"].isRLSEnabled).toBe(true);
});
