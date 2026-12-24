import "server-only";

import { and, eq } from "drizzle-orm";
import { cache } from "react";
import { getQuestMosques } from "@/app/quest/_lib/queries";
import { db } from "@/db";
import { institutions, ramadhanCampaigns } from "@/db/schema";
import { districtByName } from "@/lib/features/quest/districts";
import { toDateString } from "@/lib/ramadhan";
import { visible, clock } from "./clock";
import type { MissingQrMosque } from "./missing-qr";

export type RamadhanCampaignDay = {
	id: number;
	year: number;
	dayNumber: number;
	featuredDate: string;
	institutionId: number;
	caption: string | null;
	curatedBy: string | null;
	institutionName: string;
	institutionSlug: string;
	institutionCategory: string;
	institutionState: string;
	institutionCity: string;
	qrImage: string | null;
	qrContent: string | null;
	supportedPayment: string[] | null;
};

export const getCampaignByYear = cache(async (year: number) => {
	const rows = await db
		.select({
			id: ramadhanCampaigns.id,
			year: ramadhanCampaigns.year,
			dayNumber: ramadhanCampaigns.dayNumber,
			featuredDate: ramadhanCampaigns.featuredDate,
			institutionId: ramadhanCampaigns.institutionId,
			caption: ramadhanCampaigns.caption,
			curatedBy: ramadhanCampaigns.curatedBy,
			institutionName: institutions.name,
			institutionSlug: institutions.slug,
			institutionCategory: institutions.category,
			institutionState: institutions.state,
			institutionCity: institutions.city,
			qrImage: institutions.qrImage,
			qrContent: institutions.qrContent,
			supportedPayment: institutions.supportedPayment,
		})
		.from(ramadhanCampaigns)
		.innerJoin(
			institutions,
			and(
				eq(ramadhanCampaigns.institutionId, institutions.id),
				eq(institutions.status, "approved"),
			),
		)
		.where(
			and(
				eq(ramadhanCampaigns.year, year),
				visible,
				eq(institutions.isActive, true),
			),
		)
		.orderBy(ramadhanCampaigns.dayNumber);

	return rows.map((r) => ({
		...r,
		featuredDate:
			typeof r.featuredDate === "string"
				? r.featuredDate
				: toDateString(r.featuredDate as Date),
		supportedPayment: r.supportedPayment as string[] | null,
	})) as RamadhanCampaignDay[];
});
export async function getTodaysFeatured() {
	const { date } = await clock();
	return (
		(await getCampaignByYear(Number(date.slice(0, 4)))).find(
			(r) => r.featuredDate === date,
		) ?? null
	);
}
/**
 * Quest mosques that still need a QR, trimmed to what the location-gated
 * Ramadhan block needs. The underlying Quest query is cached for 5 minutes and
 * tied to the `quest-mosques` tag.
 */
export async function getMissingQrMosques(): Promise<MissingQrMosque[]> {
	const mosques = await getQuestMosques(null);

	return mosques.flatMap((mosque) => {
		if (mosque.status === "has_qr" || mosque.submissionClosed || !mosque.coords)
			return [];
		const district = districtByName(mosque.district);
		if (!district) return [];

		return [
			{
				id: mosque.id,
				name: mosque.name,
				district: district.name,
				districtSlug: district.slug,
				coords: mosque.coords,
				status: mosque.status,
			},
		];
	});
}
