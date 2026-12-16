import { eq, sql, and } from "drizzle-orm";
import { eligible, standings, type Tx } from "@/app/ramadhan/undi/store";
import {
	campaignAudit,
	ramadhanCampaigns as calendar,
	prayerSchedule,
	votingSessions,
} from "@/db/schema";
import {
	campaignDate,
	days,
	placements,
	validatePrayer,
} from "@/lib/ramadan-voting";
export async function projected(
	tx: Tx,
	s: typeof votingSessions.$inferSelect,
	duration = s.duration,
) {
	const order = await tx.execute<{ state: string }>(
		sql`select i.state from ramadhan_campaigns c join institutions i on c.institution_id=i.id where c.year=2026 order by c.day_number`,
	);
	return placements(
		(await standings(tx, s)).rows,
		order.map((r) => r.state),
		duration,
	);
}
export async function timetable() {
	const months = await Promise.all(
		[2, 3].map(async (month) => {
			const res = await fetch(
				"https://api.waktusolat.app/v2/solat/WLY01?year=2027&month=" + month,
				{ cache: "no-store", signal: AbortSignal.timeout(10000) },
			);
			if (!res.ok) throw new Error("Waktu Solat tidak tersedia");
			const data = await res.json();
			if (
				data.zone !== "WLY01" ||
				data.year !== 2027 ||
				data.month_number !== month
			)
				throw new Error("Zon tidak sah");
			return data.prayers as { day: number; maghrib: number }[];
		}),
	);
	return [...days, 31].map((d) => {
		const evening = campaignDate(d - 1);
		const p = months[Number(evening.slice(5, 7)) - 2].find(
			(p) => p.day === Number(evening.slice(-2)),
		);
		return validatePrayer(evening, new Date(Number(p?.maghrib) * 1000));
	});
}
export async function syncTimes(tx: Tx) {
	await tx.execute(
		sql`update ramadhan_campaigns c set reveal_at=p.maghrib from prayer_schedule p where c.year=2027 and p.evening=c.featured_date-1 and (c.reveal_at is null or c.reveal_at>now())`,
	);
}
type Entry = {
	dayNumber: number;
	institutionId: number;
	caption: string | null;
};
export async function replace(
	tx: Tx,
	s: typeof votingSessions.$inferSelect,
	actor: string,
	entries: Entry[],
	action: string,
	duration = s.duration,
) {
	const old = await tx.select().from(calendar).where(eq(calendar.year, 2027));
	const locked = old.filter(
		(r) =>
			r.adminPick ||
			r.dayNumber === 27 ||
			(s.active && r.revealAt && r.revealAt.getTime() <= Date.now()),
	);
	for (const r of locked) {
		if (
			!entries.some(
				(e) =>
					e.dayNumber === r.dayNumber && e.institutionId === r.institutionId,
			)
		)
			throw new Error("Pilihan dikunci");
	}
	if (!entries.some((e) => e.dayNumber === 27))
		throw new Error("Pilih masjid malam ke-27");
	if (s.generated || action === "generate") {
		const winners = await projected(tx, s, duration);
		for (const [day, id] of winners)
			if (!entries.some((e) => e.dayNumber === day && e.institutionId === id))
				throw new Error("Kedudukan akhir dikunci");
	}
	if (s.active && entries.length !== 30)
		throw new Error("Kalendar belum lengkap");
	await tx
		.delete(calendar)
		.where(
			and(
				eq(calendar.year, 2027),
				sql`not admin_pick and (reveal_at is null or reveal_at>now() or not ${s.active})`,
			),
		);
	const changed = entries.filter(
		(e) => !locked.some((r) => r.dayNumber === e.dayNumber),
	);
	if (changed.length)
		await tx.insert(calendar).values(
			changed.map((e) => ({
				...e,
				year: 2027,
				curatedBy: actor,
				featuredDate: new Date(campaignDate(e.dayNumber)),
				adminPick: e.dayNumber === 27,
			})),
		);
	await verify(tx, false);
	await syncTimes(tx);
	await tx
		.insert(campaignAudit)
		.values({ actor, action, details: { old, entries, duration } });
}
export async function verify(tx: Tx, complete: boolean) {
	const [{ total, valid, pick }] = await tx.execute<{
		total: number;
		valid: number;
		pick: boolean;
	}>(
		sql`select count(*)::int total,count(*) filter(where ${eligible} and c.day_number between 1 and 30 and c.featured_date=date '2027-02-07'+c.day_number)::int valid,bool_or(c.day_number=27 and c.admin_pick) pick from ramadhan_campaigns c join institutions i on c.institution_id=i.id where c.year=2027`,
	);
	if (!pick || total !== valid || (complete && total !== 30))
		throw new Error("Semak tarikh dan kelayakan masjid");
	if (complete) {
		const times = await tx.select().from(prayerSchedule);
		for (const d of [...days, 31]) {
			const date = campaignDate(d - 1);
			validatePrayer(
				date,
				times.find((t) => t.evening === date)?.maghrib ?? new Date(NaN),
			);
		}
	}
}
