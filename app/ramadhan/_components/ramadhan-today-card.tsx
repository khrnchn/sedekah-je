"use client";

import Image from "next/image";
import { Card, CardContent } from "@/components/ui/card";
import { getCategoryIconPath } from "../_lib/category-icon";
import type { RamadhanCampaignDay } from "../_lib/queries";
import { buildRamadhanShareMessage } from "../_lib/share-message";
import { RamadhanCampaignCtaRow } from "./ramadhan-campaign-cta-row";
import { RamadhanQrMedia } from "./ramadhan-qr-media";

type RamadhanTodayCardProps = {
	featured: RamadhanCampaignDay;
	baseUrl: string;
	duration?: number;
};

export function RamadhanTodayCard({
	featured,
	baseUrl,
	duration = 30,
}: RamadhanTodayCardProps) {
	const headline =
		duration === 29 && featured.dayNumber === 30
			? "QR Hari Ini — 1 Syawal"
			: `QR Hari Ini — Hari ke-${featured.dayNumber}/${duration} Ramadan`;
	const institutionUrl = `${baseUrl}/${featured.institutionCategory}/${featured.institutionSlug}`;
	const customMessage = buildRamadhanShareMessage({
		headline,
		institutionName: featured.institutionName,
		institutionState: featured.institutionState,
		url: institutionUrl,
	});

	return (
		<Card className="relative overflow-hidden border-primary/15 bg-primary/5">
			<div className="opacity-12 ramadhan-bg absolute inset-0" />
			<CardContent className="relative flex flex-col gap-6 p-6 sm:flex-row">
				<div className="flex-1 space-y-4">
					<div>
						<p className="text-sm font-medium text-primary">{headline}</p>
						<h2 className="text-2xl font-bold text-foreground">
							{featured.institutionName}
						</h2>
						<p className="text-sm text-muted-foreground">
							{featured.institutionCity}, {featured.institutionState}
						</p>
						<div className="mt-2 flex items-center gap-2">
							<Image
								src={getCategoryIconPath(featured.institutionCategory)}
								alt=""
								width={28}
								height={28}
							/>
							<span className="text-sm capitalize text-muted-foreground">
								{featured.institutionCategory.replace("-", " ")}
							</span>
						</div>
					</div>
					{featured.caption && (
						<p className="text-sm text-muted-foreground">{featured.caption}</p>
					)}
					<RamadhanCampaignCtaRow
						institutionCategory={featured.institutionCategory}
						institutionSlug={featured.institutionSlug}
						institutionName={featured.institutionName}
						customMessage={customMessage}
					/>
				</div>
				<div className="flex flex-shrink-0 justify-center">
					<RamadhanQrMedia
						day={featured}
						size={200}
						imageClassName="rounded-lg bg-white p-2"
					/>
				</div>
			</CardContent>
		</Card>
	);
}
