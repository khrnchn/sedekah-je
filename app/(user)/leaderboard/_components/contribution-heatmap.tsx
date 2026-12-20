"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { buildWeeks } from "../_lib/heatmap";

const levelClass = [
	"bg-muted",
	"bg-primary/40",
	"bg-primary/60",
	"bg-primary/80",
	"bg-primary",
];
const monthLabel = new Intl.DateTimeFormat("ms-MY", {
	month: "short",
	timeZone: "UTC",
});
const dayLabel = new Intl.DateTimeFormat("ms-MY", {
	weekday: "long",
	day: "numeric",
	month: "short",
	year: "numeric",
	timeZone: "UTC",
});

type Props = {
	days: Record<string, number>;
	today: string;
};

export function ContributionHeatmap({ days, today }: Props) {
	const [selected, setSelected] = useState<string | null>(null);
	const weeks = buildWeeks(today, days);
	const inRange = weeks.flat().filter((day) => day !== null);
	const total = inRange.reduce((sum, day) => sum + day.count, 0);
	const activeDays = inRange.filter((day) => day.count > 0).length;
	const busiest = Math.max(0, ...inRange.map((day) => day.count));
	const selectedCount = selected ? (days[selected] ?? 0) : 0;

	return (
		<div className="flex flex-col gap-2">
			{/* rtl makes the scroller start at the latest week; children flip back to ltr. */}
			<div dir="rtl" className="flex overflow-x-auto pb-1">
				<div
					dir="ltr"
					aria-label={`${total} QR diluluskan dalam setahun, ${activeDays} hari aktif`}
					className="mr-auto flex flex-col gap-1"
				>
					<div className="flex gap-[3px] text-[10px] leading-none text-muted-foreground">
						{weeks.map((week, index) => {
							const first = week[0];
							const startsMonth =
								first && Number(first.date.slice(8)) <= 7 && index > 0;
							return (
								<span
									key={first?.date ?? index}
									className="w-2.5 overflow-visible whitespace-nowrap"
								>
									{startsMonth ? monthLabel.format(Date.parse(first.date)) : ""}
								</span>
							);
						})}
					</div>
					<div className="flex gap-[3px]">
						{weeks.map((week, index) => (
							<div
								key={week[0]?.date ?? index}
								className="flex flex-col gap-[3px]"
							>
								{week.map((day, weekday) =>
									day ? (
										<button
											type="button"
											tabIndex={-1}
											key={day.date}
											title={`${day.date}: ${day.count} QR`}
											aria-label={`${day.date}: ${day.count} QR`}
											onClick={() =>
												setSelected(day.date === selected ? null : day.date)
											}
											className={cn(
												"size-2.5 cursor-pointer rounded-[2px]",
												levelClass[day.level],
												selected === day.date &&
													"ring-1 ring-foreground ring-offset-1 ring-offset-card",
											)}
										/>
									) : (
										<span key={weekday} className="size-2.5" />
									),
								)}
							</div>
						))}
					</div>
				</div>
			</div>

			<div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-muted-foreground">
				<p aria-live="polite">
					{selected ? (
						<>
							{dayLabel.format(Date.parse(selected))}:{" "}
							<span className="font-semibold tabular-nums text-foreground">
								{selectedCount}
							</span>{" "}
							QR
						</>
					) : (
						<>
							<span className="font-semibold tabular-nums text-foreground">
								{activeDays}
							</span>{" "}
							hari aktif · paling banyak{" "}
							<span className="font-semibold tabular-nums text-foreground">
								{busiest}
							</span>{" "}
							sehari
						</>
					)}
				</p>
				<div className="flex items-center gap-1" aria-hidden>
					Kurang
					{levelClass.map((className) => (
						<span
							key={className}
							className={cn("size-2.5 rounded-[2px]", className)}
						/>
					))}
					Lebih
				</div>
			</div>
		</div>
	);
}
