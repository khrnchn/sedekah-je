// Release-only migration. Never replay older baseline migrations on production.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import postgres from "postgres";
import journal from "../db/migrations/meta/_journal.json";

const entry = journal.entries.find((e) => e.tag === "0019_ramadan_voting")!;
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
		await tx`select pg_advisory_xact_lock(2027,19)`;
		const [schema] =
			await tx`select to_regclass('public.voting_sessions') is not null as installed,to_regclass('drizzle.__drizzle_migrations') is not null as tracked`;
		if (schema.installed) {
			const [s] = await tx`select year from voting_sessions where year=2027`;
			if (!s) throw new Error("Missing 2027 session");
			console.log("Ramadan migration already installed");
			return;
		}
		const [pick] =
			await tx`select c.institution_id from ramadhan_campaigns c join institutions i on i.id=c.institution_id where c.year=2027 and c.day_number=27 and c.featured_date='2027-03-06' and i.status='approved' and i.is_active and i.category='masjid' and coalesce(nullif(trim(i.qr_content),''),nullif(trim(i.qr_image),'')) is not null for update of c`;
		if (!pick) throw new Error("Missing or ineligible day 27 selection");
		for (const statement of migration.split("--> statement-breakpoint"))
			await tx.unsafe(statement);
		const [checks] = await tx`select
 exists(select from ramadhan_campaigns where year=2027 and day_number=27 and admin_pick and institution_id=${pick.institution_id} and reveal_at='2027-03-05 19:28+08') reserved,
 (select count(*)::int from prayer_schedule where evening between '2027-02-07' and '2027-03-09' and (maghrib at time zone 'Asia/Kuala_Lumpur')::date=evening) evenings,
 (select count(distinct i.state)::int from ramadhan_campaigns c join institutions i on c.institution_id=i.id where c.year=2026) regions,
 exists(select from voting_sessions where year=2027 and not paused and not active and frozen_at is null) ready`;
		if (
			!checks.reserved ||
			!checks.ready ||
			checks.evenings !== 31 ||
			!checks.regions
		)
			throw new Error("Incomplete campaign: " + JSON.stringify(checks));
		if (schema.tracked) {
			const [last] =
				await tx`select created_at from drizzle.__drizzle_migrations order by created_at desc limit 1`;
			if (Number(last?.created_at) >= entry.when)
				throw new Error("Unexpected migration history");
			await tx`insert into drizzle.__drizzle_migrations(hash,created_at) values(${hash},${entry.when})`;
		}
		console.log("Ramadan 2027 checks", JSON.stringify(checks));
	});
	console.log("Ramadan migration committed");
} finally {
	await db.end();
}
