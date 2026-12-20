"use client";

import { Check, ChevronLeft, ChevronRight, LockKeyhole } from "lucide-react";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const key = "sedekahje:rekod:v1";
const dayMs = 86400000;
const monthLabel = new Intl.DateTimeFormat("ms-MY", {
	month: "long",
	year: "numeric",
	timeZone: "UTC",
});
const dateLabel = new Intl.DateTimeFormat("ms-MY", {
	dateStyle: "long",
	timeZone: "UTC",
});

function readDays(): Set<string> {
	const days: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
	if (!Array.isArray(days) || !days.every((day) => typeof day === "string"))
		throw new Error("Invalid records");
	return new Set(days);
}

type Props = {
	today: string;
	compact?: boolean;
	ramadan?: { start: string; duration: number };
};

export function Tracker({ today, compact, ramadan }: Props) {
	const [records, setRecords] = useState<Set<string> | null>(null);
	const [error, setError] = useState(false);
	const [month, setMonth] = useState<string>();
	const current = today.slice(0, 7);
	const first = new Date(ramadan?.start ?? (month ?? current) + "-01");
	const adjacent = (offset: number, day = 1) =>
		new Date(
			Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + offset, day),
		);
	const length = ramadan?.duration ?? adjacent(1, 0).getUTCDate();
	const dates = Array.from({ length }, (_, i) =>
		new Date(first.getTime() + i * dayMs).toISOString().slice(0, 10),
	);
	const count = dates.filter((date) => records?.has(date)).length;
	const done = records?.has(today);

	useEffect(() => {
		function sync() {
			try {
				setRecords(readDays());
				setError(false);
			} catch {
				setRecords(null);
				setError(true);
			}
		}
		sync();
		window.addEventListener(key, sync);
		window.addEventListener("storage", sync);
		window.addEventListener("pageshow", sync);
		return () => {
			window.removeEventListener(key, sync);
			window.removeEventListener("storage", sync);
			window.removeEventListener("pageshow", sync);
		};
	}, []);

	function toggle(date: string) {
		try {
			const updated = readDays();
			if (updated.has(date)) updated.delete(date);
			else updated.add(date);
			localStorage.setItem(key, JSON.stringify([...updated]));
			window.dispatchEvent(new Event(key));
			setError(false);
		} catch {
			setError(true);
		}
	}

	const errorMessage = error && (
		<p role="alert" className="text-center text-sm text-destructive">
			Semak tetapan storan pelayar.
		</p>
	);
	const todayButton = (
		<Button
			className="h-11 w-full gap-2"
			variant={done ? "secondary" : "default"}
			disabled={!records || (compact && !!done)}
			aria-pressed={!!done}
			onClick={() => toggle(today)}
		>
			{done && <Check aria-hidden className="size-4" />}
			{done ? "Dah bersedekah hari ini" : "Saya dah bersedekah"}
		</Button>
	);
	if (compact)
		return (
			<div className="ph-no-capture space-y-2">
				{todayButton}
				{errorMessage}
			</div>
		);
	return (
		<section
			aria-label="Rekod Sedekah"
			className={cn(
				"ph-no-capture mx-auto w-full max-w-md space-y-4",
				ramadan && "rounded-2xl border bg-card p-3 text-card-foreground sm:p-5",
			)}
		>
			<div className="flex items-center justify-between">
				{!ramadan && (
					<Button
						size="icon"
						variant="ghost"
						aria-label="Bulan lepas"
						onClick={() => setMonth(adjacent(-1).toISOString().slice(0, 7))}
					>
						<ChevronLeft className="size-5" />
					</Button>
				)}
				<h2 className="mx-auto font-bold" aria-live="polite">
					{ramadan ? "Rekod Sedekah Ramadan" : monthLabel.format(first)}
				</h2>
				{!ramadan && (
					<Button
						size="icon"
						variant="ghost"
						aria-label="Bulan depan"
						disabled={!month || month >= current}
						onClick={() => setMonth(adjacent(1).toISOString().slice(0, 7))}
					>
						<ChevronRight className="size-5" />
					</Button>
				)}
			</div>
			<div className="grid grid-cols-7 gap-1 text-center text-sm">
				{!ramadan &&
					["Isn", "Sel", "Rab", "Kha", "Jum", "Sab", "Ahd"].map((label) => (
						<span key={label} className="pb-1 text-xs text-muted-foreground">
							{label}
						</span>
					))}
				{dates.map((date, i) => {
					const marked = records?.has(date) ?? false;
					return (
						<button
							key={date}
							type="button"
							style={
								i === 0 && !ramadan
									? { gridColumnStart: ((first.getUTCDay() + 6) % 7) + 1 }
									: undefined
							}
							aria-current={date === today ? "date" : undefined}
							aria-pressed={marked}
							aria-label={
								ramadan
									? i + 1 + " Ramadan"
									: dateLabel.format(Date.parse(date))
							}
							disabled={!records || date > today}
							onClick={() => toggle(date)}
							className={cn(
								"relative h-11 rounded-lg font-medium tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:text-muted-foreground/60",
								marked
									? "bg-primary text-primary-foreground enabled:hover:brightness-90"
									: "enabled:hover:bg-accent",
								date === today && "ring-2 ring-inset ring-foreground",
							)}
						>
							{ramadan ? i + 1 : Number(date.slice(8))}
							{marked && (
								<Check
									aria-hidden
									className="absolute right-1 top-1 size-2.5"
									strokeWidth={3}
								/>
							)}
						</button>
					);
				})}
			</div>
			<p aria-live="polite" className="text-center text-sm font-medium">
				{records
					? count
						? count + " hari bersedekah"
						: "Tandakan hari anda bersedekah."
					: error
						? "Rekod tidak tersedia."
						: "…"}
			</p>
			{errorMessage}
			{dates.includes(today)
				? todayButton
				: !ramadan && (
						<Button
							className="h-11 w-full gap-2"
							variant="outline"
							onClick={() => setMonth(undefined)}
						>
							Kembali ke bulan ini
						</Button>
					)}
			<p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
				<LockKeyhole aria-hidden className="size-3.5" />
				Disimpan dalam pelayar ini sahaja.
			</p>
		</section>
	);
}
