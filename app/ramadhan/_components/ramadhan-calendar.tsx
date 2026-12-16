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

const WEEKDAYS = ["Ahd", "Isn", "Sel", "Rab", "Kha", "Jum", "Sab"] as const;

function formatMonthRange(startDate: string): string {
	const start = new Date(`${startDate}T00:00:00Z`);
	const end = new Date(start);
	end.setUTCDate(end.getUTCDate() + 29);
	const month = new Intl.DateTimeFormat("ms-MY", {
		month: "long",
		timeZone: "UTC",
	});
	const year = new Intl.DateTimeFormat("ms-MY", {
		year: "numeric",
		timeZone: "UTC",
	});

	return start.getUTCMonth() === end.getUTCMonth()
		? `${month.format(start)} ${year.format(start)}`
		: `${month.format(start)} – ${month.format(end)} ${year.format(end)}`;
}

type RamadhanCalendarProps = {
	duration?: number;
	year: number;
	startDate: string;
	campaignByDay: Record<number, RamadhanCampaignDay>;
	todayDayNumber: number | null;
	todayDateStr: string;
	baseUrl: string;
};

export function RamadhanCalendar({
	duration = 30,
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

	const start = new Date(`${startDate}T00:00:00Z`);
	const leadingBlanks = start.getUTCDay();
	const trailingBlanks = (7 - ((leadingBlanks + 30) % 7)) % 7;

	const days = Array.from({ length: 30 }, (_, i) => {
		const dayNumber = i + 1;
		const date = new Date(start);
		date.setUTCDate(date.getUTCDate() + i);
		const featuredDate = date.toISOString().slice(0, 10);
		const isToday = todayDateStr === featuredDate;
		const isPast = todayDateStr > featuredDate;
		const isFuture = !isToday && !isPast;
		// Hide institution data for future days — reveal only when the date arrives
		const day = isFuture ? null : (campaignByDay[dayNumber] ?? null);
		return (
			<RamadhanDayCard
				syawal={duration === 29 && dayNumber === 30}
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
				duration={duration}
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
					<div className="mb-3 flex items-baseline justify-between gap-2">
						<p className="text-sm text-muted-foreground">
							Pilih hari untuk lihat QR & butiran
						</p>
						<p className="text-sm font-semibold text-foreground">
							{formatMonthRange(startDate)}
						</p>
					</div>
					<div className="overflow-hidden rounded-xl border border-border bg-card">
						<div className="grid grid-cols-7 border-b border-border/70 bg-muted/30">
							{WEEKDAYS.map((weekday) => (
								<div
									key={weekday}
									className="py-2 text-center text-[10px] font-semibold uppercase tracking-wide text-muted-foreground sm:text-[11px]"
								>
									{weekday}
								</div>
							))}
						</div>
						<div className="grid grid-cols-7">
							{Array.from({ length: leadingBlanks }).map((_, i) => (
								<div
									key={`leading-${i}`}
									aria-hidden
									className="min-h-[62px] border-b border-r border-border/60 bg-muted/10 sm:min-h-[96px]"
								/>
							))}
							{days}
							{Array.from({ length: trailingBlanks }).map((_, i) => (
								<div
									key={`trailing-${i}`}
									aria-hidden
									className="min-h-[62px] border-b border-r border-border/60 bg-muted/10 sm:min-h-[96px]"
								/>
							))}
						</div>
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
