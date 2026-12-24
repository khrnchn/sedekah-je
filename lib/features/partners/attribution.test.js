import { expect, test } from "bun:test";
import { PgDialect } from "drizzle-orm/pg-core";
import { partnerAttributionNameSql } from "./attribution";

test("moderation attribution resolves onboarded partner organization and keeps legacy user attribution", () => {
	const query = new PgDialect().sqlToQuery(partnerAttributionNameSql());
	expect(query.sql).toContain('"partners"');
	expect(query.sql).toContain('"partner_applications"');
	expect(query.sql).toContain('"onboarded_partner_id"');
	expect(query.sql).toContain('"organization"');
	expect(query.sql).toContain('"partner_id"');
	expect(query.sql).toContain('"users"');
});
