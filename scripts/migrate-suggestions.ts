// Run only 0020 with the same role as the server. Never replay baseline migrations.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import postgres from "postgres";
import journal from "../db/migrations/meta/_journal.json";

const entry = journal.entries.find((e) => e.tag === "0020_suggestions")!;
const migration = readFileSync(`db/migrations/${entry.tag}.sql`, "utf8");
const hash = createHash("sha256").update(migration).digest("hex");
if (!process.env.DATABASE_URL) throw new Error("Missing DATABASE_URL");
const db = postgres(process.env.DATABASE_URL, {
	max: 1,
	prepare: false,
	connect_timeout: 12,
});
try {
	await db.begin(async (tx) => {
		await tx`set local lock_timeout='8s'`;
		await tx`select pg_advisory_xact_lock(2027,20)`;
		await tx`set local search_path=public`;
		const [state] =
			await tx`select to_regclass('public.suggestions') is not null installed, to_regclass('drizzle.__drizzle_migrations') is not null tracked`;
		if (!state.installed) {
			for (const statement of migration.split("--> statement-breakpoint"))
				await tx.unsafe(statement);
		}
		if (state.tracked) {
			const [record] =
				await tx`select hash from drizzle.__drizzle_migrations where created_at=${entry.when}`;
			if (record?.hash !== hash) {
				if (record || state.installed)
					throw new Error("Unexpected 0020 migration history");
				const [last] =
					await tx`select max(created_at) as latest from drizzle.__drizzle_migrations`;
				if (Number(last.latest) >= entry.when)
					throw new Error("Unexpected migration order");
				await tx`insert into drizzle.__drizzle_migrations(hash,created_at) values(${hash},${entry.when})`;
			}
		}
		const [access] =
			await tx`select relrowsecurity and not row_security_active(oid)
 and has_table_privilege(oid,'SELECT') and has_table_privilege(oid,'INSERT')
 and has_table_privilege(oid,'UPDATE') and has_sequence_privilege(pg_get_serial_sequence('public.suggestions','id'),'USAGE')
 and to_regclass('public.suggestions_user_created_idx') is not null as ready
 from pg_class where oid='public.suggestions'::regclass`;
		if (!access?.ready)
			throw new Error("Suggestions runtime role or schema check failed");
		await tx`select id,user_id,category,message,created_at,reviewed_at from suggestions limit 0`;
	});
	console.log("Suggestions 0020 committed and runtime access verified");
} finally {
	await db.end();
}
