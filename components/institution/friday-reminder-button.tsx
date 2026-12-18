"use client";

import { CalendarPlus, Download } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
	buildFridayReminderIcs,
	getFridayReminderFilename,
	parseFridayReminderTime,
} from "@/lib/features/friday-reminder/ics";
import { cn } from "@/lib/utils";

const DEFAULT_TIME = "12:00";

type Props = {
	institution: { id: number; name: string; category: string; slug: string };
	/** Names the institution on the trigger where several reminders share a page. */
	nameInLabel?: boolean;
	className?: string;
};

/** Offers a weekly Friday calendar file built in the browser; nothing is sent or stored. */
export function FridayReminderButton({
	institution,
	nameInLabel = false,
	className,
}: Props) {
	const timeId = useId();
	const hintId = useId();
	const [time, setTime] = useState(DEFAULT_TIME);
	const [isFileReady, setIsFileReady] = useState(false);
	const parsedTime = parseFridayReminderTime(time);

	const handleDownload = () => {
		if (!parsedTime) return;
		try {
			const ics = buildFridayReminderIcs({ ...institution, time: parsedTime });
			const url = URL.createObjectURL(
				new Blob([ics], { type: "text/calendar;charset=utf-8" }),
			);
			const link = document.createElement("a");
			link.href = url;
			link.download = getFridayReminderFilename(institution.slug);
			document.body.appendChild(link);
			link.click();
			document.body.removeChild(link);
			// Mobile browsers read the file after the click returns.
			window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
			setIsFileReady(true);
		} catch (error) {
			console.error("Friday reminder error:", error);
			toast.error("Gagal menyediakan fail kalendar. Cuba lagi.");
		}
	};

	return (
		<Dialog onOpenChange={(open) => !open && setIsFileReady(false)}>
			<DialogTrigger asChild>
				<Button
					type="button"
					variant="outline"
					aria-label={
						nameInLabel
							? `Ingatkan saya setiap Jumaat: ${institution.name}`
							: undefined
					}
					className={cn("h-11 gap-2 text-sm", className)}
				>
					<CalendarPlus className="size-4 shrink-0" aria-hidden />
					Ingatkan saya setiap Jumaat
				</Button>
			</DialogTrigger>
			<DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-xl p-5">
				<DialogHeader className="text-left">
					<DialogTitle className="pr-6 leading-snug">
						Peringatan sedekah Jumaat
					</DialogTitle>
					<DialogDescription className="[overflow-wrap:anywhere]">
						Muat turun fail kalendar untuk{" "}
						<strong className="text-foreground">{institution.name}</strong>.
						Kalendar anda akan mengingatkan anda setiap Jumaat dengan pautan ke
						halaman kod QR terkini.
					</DialogDescription>
				</DialogHeader>

				<div className="grid gap-2">
					<Label htmlFor={timeId}>Masa peringatan (waktu Malaysia)</Label>
					<Input
						id={timeId}
						type="time"
						required
						value={time}
						onChange={(event) => {
							setTime(event.target.value);
							setIsFileReady(false);
						}}
						aria-invalid={!parsedTime}
						aria-describedby={hintId}
						className="h-12 w-full text-base"
					/>
					<p id={hintId} className="text-sm text-muted-foreground">
						{parsedTime
							? "Masa dan ulangan boleh ditukar kemudian dalam aplikasi kalendar anda."
							: "Pilih masa peringatan dahulu."}
					</p>
				</div>

				<DialogFooter className="flex-col gap-3 sm:flex-col sm:space-x-0">
					<Button
						type="button"
						className="h-12 w-full gap-2 text-base"
						disabled={!parsedTime}
						onClick={handleDownload}
					>
						<Download className="size-5" aria-hidden />
						Muat turun fail kalendar
					</Button>
					<div>
						{/* Stays rendered while empty so screen readers announce the update; an empty block takes no space. */}
						<output className="block text-sm text-muted-foreground [&:not(:empty)]:mb-3">
							{isFileReady &&
								"Fail .ics telah disediakan. Buka fail itu daripada muat turun anda, kemudian sahkan dalam aplikasi kalendar untuk menambah peringatan."}
						</output>
						<p className="text-xs text-muted-foreground">
							Tiada akaun diperlukan. Fail dijana pada peranti ini dan
							sedekah.je tidak menyimpan peringatan anda.
						</p>
					</div>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
