"use client";

import { CheckCircle2, Flag, Loader2 } from "lucide-react";
import posthog from "posthog-js";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import {
	bankAccountReportReasons,
	institutionReportReasons,
	type QrReportReason,
	qrReportReasonLabels,
} from "@/lib/features/qr-report/reasons";
import { qrReportNoteMaxLength } from "@/lib/features/qr-report/validations";

type Props = {
	institutionId: number;
	institutionName: string;
	bankAccount?: { id: number; label: string };
};

export function ReportQrButton({
	institutionId,
	institutionName,
	bankAccount,
}: Props) {
	const reasons = bankAccount
		? bankAccountReportReasons
		: institutionReportReasons;
	const [open, setOpen] = useState(false);
	const [reason, setReason] = useState<QrReportReason | null>(null);
	const [note, setNote] = useState("");
	const [honeypot, setHoneypot] = useState("");
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [isSubmitted, setIsSubmitted] = useState(false);
	const [wasDuplicate, setWasDuplicate] = useState(false);
	// Closing the dialog starts a new session; a late response from the old
	// one must not repopulate the fresh form with a success state.
	const sessionRef = useRef(0);

	const reset = () => {
		sessionRef.current += 1;
		setReason(null);
		setNote("");
		setHoneypot("");
		setIsSubmitted(false);
		setWasDuplicate(false);
		setIsSubmitting(false);
	};

	const handleOpenChange = (next: boolean) => {
		setOpen(next);
		if (!next) reset();
	};

	const handleSubmit = async (event: React.FormEvent) => {
		event.preventDefault();
		if (!reason) return;

		const session = sessionRef.current;
		setIsSubmitting(true);
		try {
			const response = await fetch("/api/reports", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					institutionId,
					reason,
					bankAccountId: bankAccount?.id,
					note,
					website: honeypot,
				}),
			});
			const data = (await response.json().catch(() => null)) as {
				error?: string;
				duplicate?: boolean;
			} | null;

			if (!response.ok) {
				if (sessionRef.current === session) {
					toast.error(data?.error ?? "Gagal menghantar laporan. Cuba lagi.");
				}
				return;
			}

			posthog.capture("qr_report_submitted", {
				institution_id: institutionId,
				reason,
				target: bankAccount ? "bank_account" : "institution",
				is_duplicate: Boolean(data?.duplicate),
			});

			if (sessionRef.current !== session) return;

			setWasDuplicate(Boolean(data?.duplicate));
			setIsSubmitted(true);
		} catch (error) {
			console.error("Report QR error:", error);
			if (sessionRef.current === session) {
				toast.error("Gagal menghantar laporan. Cuba lagi.");
			}
		} finally {
			if (sessionRef.current === session) {
				setIsSubmitting(false);
			}
		}
	};

	return (
		<>
			{bankAccount ? (
				<Button
					type="button"
					variant="ghost"
					size="icon"
					onClick={() => setOpen(true)}
					className="-my-1 -mr-2 size-8 shrink-0 text-muted-foreground"
					aria-label={`Laporkan akaun ${bankAccount.label}`}
					title="Laporkan akaun"
				>
					<Flag className="size-3.5" aria-hidden />
				</Button>
			) : (
				<Button
					type="button"
					variant="ghost"
					size="sm"
					onClick={() => setOpen(true)}
					className="gap-1.5 text-xs text-muted-foreground"
				>
					<Flag className="size-3.5" aria-hidden />
					Laporkan masalah QR
				</Button>
			)}

			<Dialog open={open} onOpenChange={handleOpenChange}>
				<DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-md">
					{isSubmitted ? (
						<div className="flex flex-col items-center gap-3 py-4 text-center">
							<span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
								<CheckCircle2 className="size-6" aria-hidden />
							</span>
							<DialogTitle>Terima kasih</DialogTitle>
							<DialogDescription className="text-pretty">
								{wasDuplicate
									? "Laporan untuk masalah ini sudah diterima. Admin akan menyemaknya."
									: "Laporan anda telah dihantar. Admin akan menyemak kod QR ini."}
							</DialogDescription>
							<Button
								type="button"
								variant="outline"
								onClick={() => handleOpenChange(false)}
							>
								Tutup
							</Button>
						</div>
					) : (
						<form onSubmit={handleSubmit}>
							<DialogHeader>
								<DialogTitle>
									{bankAccount
										? "Laporkan akaun bank"
										: "Laporkan masalah kod QR"}
								</DialogTitle>
								<DialogDescription>
									{bankAccount
										? `Bantu kami pastikan maklumat akaun bank ${bankAccount.label} tepat.`
										: `Bantu kami pastikan kod QR ${institutionName} sah dan tepat.`}
								</DialogDescription>
							</DialogHeader>

							<div className="grid gap-4 py-4">
								<fieldset className="grid gap-2">
									<legend className="text-sm font-medium text-foreground">
										Apakah masalahnya?
									</legend>
									{reasons.map((value) => (
										<label
											key={value}
											className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border p-3 text-sm transition-colors hover:bg-muted/60 has-[:checked]:border-primary has-[:checked]:bg-primary/5"
										>
											<input
												type="radio"
												name="reason"
												value={value}
												checked={reason === value}
												onChange={() => setReason(value)}
												className="mt-0.5 size-4 shrink-0 accent-[var(--primary)]"
											/>
											<span>{qrReportReasonLabels[value]}</span>
										</label>
									))}
								</fieldset>

								<div className="grid gap-2">
									<label
										htmlFor="qr-report-note"
										className="text-sm font-medium text-foreground"
									>
										Butiran tambahan{" "}
										<span className="font-normal text-muted-foreground">
											(pilihan)
										</span>
									</label>
									<Textarea
										id="qr-report-note"
										value={note}
										onChange={(event) => setNote(event.target.value)}
										maxLength={qrReportNoteMaxLength}
										rows={3}
										placeholder="Contoh: kod QR gagal diimbas di kaunter."
									/>
									<p className="text-right text-xs text-muted-foreground">
										{note.length}/{qrReportNoteMaxLength}
									</p>
								</div>

								<input
									type="text"
									name="website"
									value={honeypot}
									onChange={(event) => setHoneypot(event.target.value)}
									tabIndex={-1}
									autoComplete="off"
									aria-hidden
									className="hidden"
								/>
							</div>

							<DialogFooter>
								<Button
									type="button"
									variant="outline"
									onClick={() => handleOpenChange(false)}
								>
									Batal
								</Button>
								<Button type="submit" disabled={!reason || isSubmitting}>
									{isSubmitting && (
										<Loader2 className="size-4 animate-spin" aria-hidden />
									)}
									Hantar laporan
								</Button>
							</DialogFooter>
						</form>
					)}
				</DialogContent>
			</Dialog>
		</>
	);
}
