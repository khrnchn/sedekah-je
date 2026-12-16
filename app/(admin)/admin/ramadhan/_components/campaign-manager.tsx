"use client";

import { format } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	getRamadhanDate,
	getRamadhanWindowForGregorianYear,
	toDateString,
} from "@/lib/ramadhan";
import { cn } from "@/lib/utils";
import { saveCampaign } from "../_lib/actions";
import { InstitutionPicker } from "./institution-picker";

type CampaignDayRow = {
	dayNumber: number;
	featuredDate: string;
	institutionId: number | null;
	institutionName: string | null;
	caption: string | null;
};

type CampaignManagerProps = {
	initialYear: number;
	initialCampaign: CampaignDayRow[];
	initialInstitutions: {
		id: number;
		name: string;
		slug: string;
		category: string;
		state: string;
	}[];
};

const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 11 }, (_, i) => CURRENT_YEAR - 2 + i);

function resolveStartDate(year: number, campaign: CampaignDayRow[]): string {
	if (year === 2027) return "2027-02-08";
	const saved = campaign[0]?.featuredDate;
	if (saved) return saved;

	const window = getRamadhanWindowForGregorianYear(year);
	return window ? toDateString(window.startDate) : `${year}-03-01`;
}

function buildDaysFromExisting(
	startDateStr: string,
	existing: CampaignDayRow[],
): CampaignDayRow[] {
	const startDate = new Date(`${startDateStr}T12:00:00`);
	const existingByDay = new Map(existing.map((e) => [e.dayNumber, e]));
	return Array.from({ length: 30 }, (_, i) => {
		const dayNumber = i + 1;
		const existingDay = existingByDay.get(dayNumber);
		const date = getRamadhanDate(startDate, dayNumber);
		return {
			dayNumber,
			featuredDate: date.toISOString().slice(0, 10),
			institutionId: existingDay?.institutionId ?? null,
			institutionName: existingDay?.institutionName ?? null,
			caption: existingDay?.caption ?? null,
		};
	});
}

export function CampaignManager({
	initialYear,
	initialCampaign,
	initialInstitutions,
}: CampaignManagerProps) {
	const router = useRouter();

	const defaultStartDate = resolveStartDate(initialYear, initialCampaign);

	const [year, setYear] = useState(initialYear);
	const [startDate, setStartDate] = useState(defaultStartDate);
	const [days, setDays] = useState<CampaignDayRow[]>(() =>
		buildDaysFromExisting(defaultStartDate, initialCampaign),
	);
	const [isPending, startTransition] = useTransition();

	// Recompute dates when year or startDate changes
	useEffect(() => {
		setDays((prev) =>
			prev.map((row) => {
				const d = new Date(`${startDate}T12:00:00`);
				d.setDate(d.getDate() + row.dayNumber - 1);
				return {
					...row,
					featuredDate: d.toISOString().slice(0, 10),
				};
			}),
		);
	}, [startDate]);

	const updateDay = useCallback(
		(dayNumber: number, updates: Partial<CampaignDayRow>) => {
			setDays((prev) =>
				prev.map((row) =>
					row.dayNumber === dayNumber ? { ...row, ...updates } : row,
				),
			);
		},
		[],
	);

	const handleSave = useCallback(() => {
		if (
			year === 2027 &&
			!window.confirm("Gantikan jadual 2027 dengan pilihan ini?")
		)
			return;
		startTransition(async () => {
			try {
				await saveCampaign(
					{
						year,
						startDate,
						days: days.map((d) => ({
							dayNumber: d.dayNumber,
							institutionId: d.institutionId,
							caption: d.caption,
						})),
					},
					year === 2027,
				);
				toast.success("Kempen Ramadan berjaya disimpan.");
			} catch (err) {
				toast.error(
					err instanceof Error ? err.message : "Gagal menyimpan kempen.",
				);
			}
		});
	}, [year, startDate, days]);

	// Sync when initialYear changes (e.g. user switched year via URL)
	useEffect(() => {
		setYear(initialYear);
		const defaultStart = resolveStartDate(initialYear, initialCampaign);
		setStartDate(defaultStart);
		setDays(buildDaysFromExisting(defaultStart, initialCampaign));
	}, [initialYear, initialCampaign]);

	const startDateAsDate = startDate
		? new Date(`${startDate}T12:00:00`)
		: undefined;
	const [datePickerOpen, setDatePickerOpen] = useState(false);

	return (
		<div className="space-y-6">
			<div className="flex flex-wrap items-end gap-4">
				<div className="flex flex-col gap-2">
					<Label className="shrink-0">Tahun</Label>
					<Select
						value={String(year)}
						onValueChange={(v) => {
							const newYear = Number(v);
							setYear(newYear);
							router.replace(`/admin/ramadhan?year=${newYear}`);
						}}
					>
						<SelectTrigger className="h-10 w-[120px]">
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							{YEARS.map((y) => (
								<SelectItem key={y} value={String(y)}>
									{y}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				</div>
				<div className="flex flex-col gap-2">
					<Label className="shrink-0">Tarikh Mula Ramadan (Gregorian)</Label>
					<Popover open={datePickerOpen} onOpenChange={setDatePickerOpen}>
						<PopoverTrigger asChild>
							<Button
								disabled={year === 2027}
								variant="outline"
								className={cn(
									"h-10 w-[180px] justify-start text-left font-normal",
									!startDate && "text-muted-foreground",
								)}
							>
								<CalendarIcon className="mr-2 h-4 w-4" />
								{startDate && startDateAsDate ? (
									format(startDateAsDate, "dd MMM yyyy")
								) : (
									<span>Pilih tarikh</span>
								)}
							</Button>
						</PopoverTrigger>
						<PopoverContent className="w-auto p-0" align="start">
							<Calendar
								mode="single"
								selected={startDateAsDate}
								onSelect={(date) => {
									if (date) {
										setStartDate(format(date, "yyyy-MM-dd"));
										setDatePickerOpen(false);
									}
								}}
								defaultMonth={startDateAsDate}
							/>
						</PopoverContent>
					</Popover>
				</div>
				<Button
					onClick={handleSave}
					disabled={isPending}
					className="h-10 shrink-0"
				>
					{isPending ? "Menyimpan..." : "Simpan"}
				</Button>
			</div>

			<div className="overflow-x-auto rounded-md border">
				<table className="w-full min-w-[640px] table-fixed text-sm">
					<thead>
						<tr className="border-b bg-muted/50">
							<th className="w-16 p-2 text-left">Hari</th>
							<th className="w-28 p-2 text-left">Tarikh</th>
							<th className="w-[40%] p-2 text-left">Institusi</th>
							<th className="p-2 text-left">Kapsyen</th>
						</tr>
					</thead>
					<tbody>
						{days.map((row) => (
							<tr key={row.dayNumber} className="border-b hover:bg-muted/30">
								<td className="p-2 font-medium">{row.dayNumber}</td>
								<td className="p-2 text-muted-foreground">
									{row.featuredDate}
								</td>
								<td className="p-2">
									{year === 2027 &&
									row.dayNumber === 27 &&
									row.institutionId &&
									initialCampaign.some((d) => d.dayNumber === 27) ? (
										<strong className="[overflow-wrap:anywhere]">
											🔒 {row.institutionName}
										</strong>
									) : (
										<InstitutionPicker
											institutions={initialInstitutions}
											value={row.institutionId}
											onChange={(id) =>
												updateDay(row.dayNumber, {
													institutionId: id,
													institutionName:
														id !== null
															? (initialInstitutions.find((i) => i.id === id)
																	?.name ?? null)
															: null,
												})
											}
											placeholder="Pilih institusi..."
										/>
									)}
								</td>
								<td className="p-2">
									<Input
										placeholder="Mesej harian (pilihan)"
										value={row.caption ?? ""}
										onChange={(e) =>
											updateDay(row.dayNumber, {
												caption: e.target.value || null,
											})
										}
										className="max-w-xs"
									/>
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</div>
	);
}
