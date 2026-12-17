import { sql, eq } from "drizzle-orm";
import { db } from "@/db";
import { campaignResults, votingSessions } from "@/db/schema";
import { type Candidate, closes, opens } from "@/lib/ramadan-voting";
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export const eligible = sql`i.status='approved' and i.is_active and i.category='masjid' and coalesce(nullif(trim(i.qr_content),''),nullif(trim(i.qr_image),'')) is not null`;
export const selectable = sql`${eligible} and not exists(select 1 from ramadhan_campaigns c where c.year=2027 and (c.admin_pick or c.day_number=27) and c.institution_id=i.id)`;
export async function sessionLock(tx: Tx, exclusive = false) {
	const [session] = await tx
		.select()
		.from(votingSessions)
		.where(eq(votingSessions.year, 2027))
		.for(exclusive ? "update" : "share");
	if (!session) throw new Error("Kempen belum disediakan");
	return session;
}
export async function standings(
	tx: Tx,
	session: typeof votingSessions.$inferSelect,
) {
	if (session.frozenAt) {
		const [result] = await tx
			.select()
			.from(campaignResults)
			.where(eq(campaignResults.year, 2027));
		return { rows: result.standings as Candidate[], voters: result.voters };
	}
	// The latest remaining vote is when the mosque reached its current total.
	const rows = await tx.execute<Candidate>(
		sql`select i.id,i.name,i.slug,i.state,i.city,count(v.voter)::int votes from institutions i left join campaign_votes v on v.mosque=i.id and v.year=2027 where ${selectable} group by i.id order by votes desc,max(v.cast_at),i.id`,
	);
	const [{ voters }] = await tx.execute<{ voters: number }>(
		sql`select count(distinct voter)::int voters from campaign_votes v join institutions i on i.id=v.mosque where year=2027 and ${selectable}`,
	);
	return { rows: Array.from(rows), voters };
}
export async function freeze() {
	if (Date.now() < closes) return;
	const [s] = await db
		.select()
		.from(votingSessions)
		.where(eq(votingSessions.year, 2027));
	if (s.frozenAt) return;
	await db.transaction(async (tx) => {
		const session = await sessionLock(tx, true);
		if (session.frozenAt) return;
		const { rows, voters } = await standings(tx, session);
		await tx
			.insert(campaignResults)
			.values({ year: 2027, standings: rows, voters });
		await tx
			.update(votingSessions)
			.set({ frozenAt: new Date() })
			.where(eq(votingSessions.year, 2027));
	});
}
export async function board(voter: string | null) {
	await freeze();
	return db.transaction(
		async (tx) => {
			const session = await sessionLock(tx);
			const { rows, voters } = await standings(tx, session);
			const counts = await tx.execute<{ mosque: number; n: number }>(
				sql`select mosque,count(*)::int n from campaign_events where year=2027 and kind='share' group by mosque`,
			);
			const shares = new Map(counts.map((c) => [c.mosque, c.n]));
			const mine = voter
				? (
						await tx.execute<{ mosque: number }>(
							sql`select mosque from campaign_votes where year=2027 and voter=${voter}`,
						)
					).map((r) => r.mosque)
				: [];
			return {
				rows: rows.map((r, index) => ({
					...r,
					rank: index + 1,
					shares: shares.get(r.id) ?? 0,
				})),
				voters,
				mine: mine.filter((id) => rows.some((r) => r.id === id)),
				authenticated: !!voter,
				paused: session.paused,
				duration: session.duration,
				now: Date.now(),
			};
		},
		{ isolationLevel: "repeatable read" },
	);
}
export async function changeVote(
	voter: string,
	id: number,
	remove: boolean,
	browser: string,
) {
	return db.transaction(async (tx) => {
		const s = await sessionLock(tx);
		// Serialize one account while allowing other voters to proceed concurrently.
		const [user] = await tx.execute(
			sql`select id from users where id=${voter} and is_active and banned is not true and exists(select 1 from accounts where user_id=users.id and provider_id='google') for update`,
		);
		if (
			!user ||
			s.paused ||
			s.frozenAt ||
			Date.now() < opens ||
			Date.now() >= closes
		)
			return null;
		if (remove) {
			const removed = await tx.execute(
				sql`delete from campaign_votes where year=2027 and voter=${voter} and mosque=${id} returning mosque`,
			);
			return removed.length ? { platform: null } : null;
		}
		// Release slots if moderation has since removed the mosque from the ballot.
		await tx.execute(
			sql`delete from campaign_votes v where year=2027 and voter=${voter} and not exists(select from institutions i where i.id=v.mosque and ${selectable})`,
		);
		const [candidate] = await tx.execute(
			sql`select id from institutions i where id=${id} and ${selectable} for share`,
		);
		if (!candidate) return null;
		if (Date.now() >= closes) return null;
		const [vote] = await tx.execute<{
			platform: string | null;
		}>(sql`insert into campaign_votes(year,voter,mosque,slot,platform,cast_at)
 select 2027,${voter},${id},n,(select platform from campaign_events where browser=${browser} and mosque=${id} and year=2027 and kind='visit' and at>now()-interval '1 day' order by at desc limit 1),clock_timestamp()
 from generate_series(1,3)n where not exists(select 1 from campaign_votes where year=2027 and voter=${voter} and slot=n) order by n limit 1 on conflict do nothing returning platform`);
		return vote ?? null;
	});
}
