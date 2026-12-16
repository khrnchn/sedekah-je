import { sql } from "drizzle-orm";
import { board, sessionLock } from "@/app/ramadhan/undi/store";
import { db } from "@/db";
import { prayerSchedule } from "@/db/schema";
import { requireAdminSession } from "@/lib/auth-helpers";
import { projected } from "./schedule";

export async function dashboard() {
	await requireAdminSession();
	const data = await board(null);
	return db.transaction(async (tx) => {
		const session = await sessionLock(tx);
		const preview = {
			29: Object.fromEntries(await projected(tx, session, 29)),
			30: Object.fromEntries(await projected(tx, session, 30)),
		};
		const prayers = await tx.select().from(prayerSchedule);
		const metrics = await tx.execute<{
			mosque: number;
			visits: number;
			conversions: number;
		}>(
			sql`select mosque,count(distinct browser)::int visits,(select count(*)::int from campaign_votes v where v.year=2027 and v.mosque=e.mosque and platform is not null) conversions from campaign_events e where year=2027 and kind='visit' group by mosque`,
		);
		const trends = await tx.execute<{
			day: string;
			votes: number;
			voters: number;
		}>(
			sql`select (cast_at at time zone 'Asia/Kuala_Lumpur')::date::text as "day",count(*)::int votes,count(distinct voter)::int voters from campaign_votes where year=2027 group by 1 order by 1 desc`,
		);
		const channels = await tx.execute<{
			platform: string;
			shares: number;
			visits: number;
		}>(
			sql`select platform,count(*) filter(where kind='share')::int shares,count(distinct browser) filter(where kind='visit')::int visits from campaign_events where year=2027 group by platform`,
		);
		const bursts = await tx.execute<{ at: string; n: number }>(
			sql`select date_trunc('minute',at at time zone 'Asia/Kuala_Lumpur')::text as "at",count(*)::int n from campaign_events where year=2027 group by 1,network having count(*)>=30 order by 1 desc limit 20`,
		);
		const excluded = await tx.execute<{
			name: string;
			status: string;
			is_active: boolean;
		}>(
			sql`select name,status,is_active from institutions where category='masjid' and (not is_active or status!='approved' or coalesce(nullif(trim(qr_content),''),nullif(trim(qr_image),'')) is null) order by name`,
		);
		return {
			rows: data.rows,
			session,
			preview,
			prayers,
			metrics: Array.from(metrics),
			trends: Array.from(trends),
			channels: Array.from(channels),
			bursts: Array.from(bursts),
			excluded: Array.from(excluded),
		};
	});
}
