"use client";

import { CalendarCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { ActionPanel } from "@/components/shared/action-panel";
import { Button } from "@/components/ui/button";
import { campaignDate } from "@/lib/ramadan-voting";
import { getTodayMYT, toDateString } from "@/lib/ramadhan";
import { getRecordDate } from "./date";
import { Tracker } from "./tracker";

export function RecordCalendar({ compact = false }: { compact?: boolean }) {
	const [date, setDate] = useState<string>();
	const [failed, setFailed] = useState(false);
	const [attempt, retry] = useState(0);
	useEffect(() => {
		let active = true;
		let timer: number;
		async function refresh() {
			try {
				const localDate = toDateString(getTodayMYT());
				const { today, next } =
					localDate >= campaignDate(0) && localDate <= campaignDate(30)
						? await getRecordDate()
						: {
								today: localDate,
								next: Date.parse(localDate + "T00:00:00+08:00") + 86400000,
							};
				if (!active) return;
				setDate(today);
				setFailed(false);
				timer = window.setTimeout(
					refresh,
					Math.max(1000, next - Date.now() + 500),
				);
			} catch {
				if (active) setFailed(true);
			}
		}
		void refresh();
		return () => {
			active = false;
			window.clearTimeout(timer);
		};
	}, [attempt]);
	if (failed)
		return (
			<Button
				variant="outline"
				onClick={() => {
					setFailed(false);
					setDate(undefined);
					retry(attempt + 1);
				}}
			>
				Cuba lagi
			</Button>
		);
	return date ? (
		<Tracker today={date} compact={compact} />
	) : (
		<output className="text-center text-sm text-muted-foreground">
			Memuatkan…
		</output>
	);
}

export function RecordPanel({ toolbar = false }: { toolbar?: boolean }) {
	return (
		<ActionPanel
			title="Rekod Sedekah"
			trigger={
				<Button
					aria-label="Rekod Sedekah"
					title="Rekod Sedekah"
					className={
						toolbar
							? "toolbar-control hidden size-10 p-0 md:inline-flex"
							: "gap-2"
					}
					variant="outline"
				>
					<CalendarCheck className="size-4" aria-hidden />
					{!toolbar && "Rekod Sedekah"}
				</Button>
			}
		>
			<RecordCalendar />
		</ActionPanel>
	);
}
