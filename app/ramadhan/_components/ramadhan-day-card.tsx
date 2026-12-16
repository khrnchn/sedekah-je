"use client";

import { Lock } from "lucide-react";
import { formatDateBMShort } from "@/lib/ramadhan";
import { cn } from "@/lib/utils";
import type { RamadhanCampaignDay } from "../_lib/queries";

type RamadhanDayCardProps = {
	day: RamadhanCampaignDay | null;
	dayNumber: number;
	featuredDate: string;
	isToday: boolean;
	isPast: boolean;
	syawal?: boolean;
	isFuture: boolean;
	isSelected: boolean;
	onSelect?: (dayNumber: number) => void;
};

const DETAIL_PANEL_ID = "ramadhan-day-detail";

export function RamadhanDayCard({
	syawal,
	day,
	dayNumber,
	featuredDate,
	isToday,
	isFuture,
	isSelected,
	onSelect,
}: RamadhanDayCardProps) {
	const dayOfMonth = Number(featuredDate.slice(8, 10));
	const month = formatDateBMShort(featuredDate).split(" ")[1] ?? "";

	const futureLabel =
		dayNumber === 27 && featuredDate.startsWith("2027")
			? "Pilihan Admin"
			: "Akan datang";
	const dayLabel = syawal ? "1 Syawal" : `Hari ${dayNumber}`;
	const label = isFuture
		? `${dayLabel}, ${futureLabel}, ${formatDateBMShort(featuredDate)}.`
		: `${dayLabel}, ${day?.institutionName ?? "belum diisi"}, ${formatDateBMShort(featuredDate)}. ${
				isSelected ? "Dipilih. Klik untuk tutup." : "Klik untuk lihat QR kod."
			}`;

	return (
		<button
			type="button"
			onClick={() => onSelect?.(dayNumber)}
			disabled={isFuture}
			aria-expanded={isSelected}
			aria-controls={DETAIL_PANEL_ID}
			aria-label={label}
			className={cn(
				"relative flex min-h-[62px] flex-col items-start gap-0.5 border-b border-r border-border/60 p-1 text-left transition-colors sm:min-h-[96px] sm:p-2",
				"focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
				isFuture
					? "cursor-default bg-muted/20 text-muted-foreground"
					: isSelected
						? "z-10 bg-primary/10 outline outline-2 -outline-offset-2 outline-primary"
						: "hover:bg-muted/60",
				!isFuture &&
					!isSelected &&
					isToday &&
					"bg-primary/[0.04] outline outline-2 -outline-offset-2 outline-primary/35",
			)}
		>
			<span className="flex w-full items-baseline justify-between gap-1">
				<span
					className={cn(
						"text-sm font-bold tabular-nums sm:text-base",
						isFuture ? "text-muted-foreground/70" : "text-foreground",
					)}
				>
					{dayOfMonth}
				</span>
				<span className="hidden text-[10px] font-medium uppercase tracking-wide text-muted-foreground sm:inline">
					{month.slice(0, 3)}
				</span>
			</span>

			<span className="whitespace-nowrap text-[9px] font-medium text-muted-foreground sm:text-[10px]">
				{syawal ? "1 Syawal" : `Hari ${dayNumber}`}
			</span>

			{day ? (
				<span
					className="mt-auto hidden w-full truncate text-[11px] font-medium leading-tight text-foreground sm:block"
					title={day.institutionName}
				>
					{day.institutionName}
				</span>
			) : isFuture ? (
				<span className="mt-auto flex flex-wrap items-center gap-1 text-[9px] text-muted-foreground sm:text-[11px]">
					<Lock className="size-3" aria-hidden />
					{futureLabel}
				</span>
			) : (
				<span className="mt-auto hidden text-[11px] text-muted-foreground sm:block">
					Belum diisi
				</span>
			)}

			{/* Compact status marker for the narrow mobile grid */}
			{day ? (
				<span
					aria-hidden
					className="mt-auto size-1.5 rounded-full bg-primary sm:hidden"
				/>
			) : isFuture ? (
				<Lock
					aria-hidden
					className="mt-auto size-3 text-muted-foreground/70 sm:hidden"
				/>
			) : null}
		</button>
	);
}

export { DETAIL_PANEL_ID };
