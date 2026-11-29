"use client";

import { useCallback, useState } from "react";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetTitle,
} from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import type { RamadhanCampaignDay } from "../_lib/queries";
import { DETAIL_PANEL_ID, RamadhanDayCard } from "./ramadhan-day-card";
import { RamadhanDayDetailPanel } from "./ramadhan-day-detail-panel";
import { RamadhanDayDetailPlaceholder } from "./ramadhan-day-detail-placeholder";

type RamadhanCalendarProps = {
	year: number;
	startDate: string;
	campaignByDay: Record<number, RamadhanCampaignDay>;
	todayDayNumber: number | null;
	todayDateStr: string;
	baseUrl: string;
};

export function RamadhanCalendar({
	startDate,
	campaignByDay,
	todayDateStr,
	baseUrl,
}: RamadhanCalendarProps) {
	const isMobile = useIsMobile();
	const [selectedDay, setSelectedDay] = useState<number | null>(null);

	const handleSelect = useCallback((dayNumber: number) => {
		setSelectedDay((prev) => (prev === dayNumber ? null : dayNumber));
	}, []);

	const handleSheetOpenChange = useCallback((open: boolean) => {
		if (!open) setSelectedDay(null);
	}, []);

	const days = Array.from({ length: 30 }, (_, i) => {
		const dayNumber = i + 1;
		const date = new Date(`${startDate}T00:00:00Z`);
		date.setUTCDate(date.getUTCDate() + i);
		const featuredDate = date.toISOString().slice(0, 10);
		const isToday = todayDateStr === featuredDate;
		const isPast = todayDateStr > featuredDate;
		const isFuture = !isToday && !isPast;
		// Hide institution data for future days — reveal only when the date arrives
		const day = isFuture ? null : (campaignByDay[dayNumber] ?? null);
		return (
			<RamadhanDayCard
				key={dayNumber}
				day={day}
				dayNumber={dayNumber}
				featuredDate={featuredDate}
				isToday={isToday}
				isPast={isPast}
				isFuture={isFuture}
				isSelected={selectedDay === dayNumber}
				onSelect={isFuture ? undefined : handleSelect}
			/>
		);
	});

	const selectedDayData = selectedDay
		? (campaignByDay[selectedDay] ?? null)
		: null;

	const detailContent =
		selectedDayData && selectedDay !== null ? (
			<RamadhanDayDetailPanel
				day={selectedDayData}
				dayNumber={selectedDay}
				baseUrl={baseUrl}
			/>
		) : null;

	const panelContent = detailContent ?? <RamadhanDayDetailPlaceholder />;

	return (
		<>
			<div className="lg:grid lg:grid-cols-[1fr_minmax(280px,360px)] lg:gap-6">
				<div>
					<p className="text-sm text-muted-foreground mb-3">
						Pilih hari untuk lihat QR & butiran
					</p>
					<div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
						{days}
					</div>
				</div>
				{/* Below lg the panel sits under the grid; at lg it becomes the sticky side column */}
				{!isMobile && (
					<aside className="mt-6 lg:mt-0">
						<div className="lg:sticky lg:top-4">
							<section
								id={DETAIL_PANEL_ID}
								aria-label={
									detailContent
										? "Butiran institusi terpilih"
										: "Pilih hari untuk lihat butiran"
								}
							>
								{panelContent}
							</section>
						</div>
					</aside>
				)}
			</div>

			{/* Mobile bottom sheet - only mount when mobile to avoid duplicate IDs */}
			{isMobile && (
				<Sheet open={selectedDay !== null} onOpenChange={handleSheetOpenChange}>
					<SheetContent
						side="bottom"
						className="max-h-[85vh] overflow-y-auto rounded-t-xl px-6 pb-8"
					>
						<SheetTitle className="sr-only">
							Butiran institusi terpilih
						</SheetTitle>
						<SheetDescription className="sr-only">
							Pilih hari dari kalendar untuk lihat QR kod dan butiran institusi.
						</SheetDescription>
						<div id={DETAIL_PANEL_ID}>{detailContent}</div>
					</SheetContent>
				</Sheet>
			)}
		</>
	);
}
