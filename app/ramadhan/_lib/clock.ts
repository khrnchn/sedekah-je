import { sql } from "drizzle-orm";
import { cache } from "react";
import { db } from "@/db";
import { campaignDate } from "@/lib/ramadan-voting";
import { getIslamicDateMYT, toDateString } from "@/lib/ramadhan";

export const visible = sql`((ramadhan_campaigns.year=2027 and ramadhan_campaigns.reveal_at<=now() and exists(select 1 from voting_sessions where year=2027 and active)) or (ramadhan_campaigns.year<>2027 and ramadhan_campaigns.featured_date<=(now() at time zone 'Asia/Kuala_Lumpur' + interval '5 hours')::date))`;
export const clock = cache(async () => {
	const now = Date.now();
	const [row] = await db.execute<{
		active: boolean;
		paused: boolean;
		duration: number;
		evening: string;
		next: string;
	}>(sql`select active,paused,duration,
 (select max(evening)::text from prayer_schedule where evening between '2027-02-07' and '2027-03-09' and maghrib<=now()) evening,
 (select min(maghrib)::text from prayer_schedule where evening between '2027-02-07' and '2027-03-09' and maghrib>now()) next
 from voting_sessions where year=2027`);
	const today = toDateString(getIslamicDateMYT());
	const inSeason = today >= "2027-02-07" && today <= "2027-03-10";
	const date = inSeason
		? row.active && row.evening
			? new Date(Date.parse(row.evening) + 86400000).toISOString().slice(0, 10)
			: campaignDate(0)
		: today;
	return {
		date,
		next: row.next ? Date.parse(row.next) : null,
		duration: row.duration,
		paused: row.paused,
		live: row.active && date >= campaignDate(1) && date <= campaignDate(30),
		now,
	};
});
