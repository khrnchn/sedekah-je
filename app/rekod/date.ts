"use server";

import { campaignDate } from "@/lib/ramadan-voting";
import { getTodayMYT, toDateString } from "@/lib/ramadhan";
import { clock } from "../ramadhan/_lib/clock";

export async function getRecordDate() {
	const date = toDateString(getTodayMYT());
	const campaign =
		date >= campaignDate(0) && date <= campaignDate(30) ? await clock() : null;
	return {
		today: campaign?.live ? campaign.date : date,
		next: campaign?.next ?? Date.parse(date + "T00:00:00+08:00") + 86400000,
	};
}
