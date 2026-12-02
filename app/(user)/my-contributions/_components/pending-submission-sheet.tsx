"use client";

import {
	Clock,
	ExternalLink,
	ImageOff,
	Link2,
	MapPin,
	Pencil,
	StickyNote,
} from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { InstitutionEditForm } from "@/app/(user)/contribute/_components/institution-form-optimized";
import { updatePendingInstitution } from "@/app/(user)/my-contributions/_lib/actions";
import {
	getPendingSubmissionForOwner,
	type PendingSubmissionForOwner,
} from "@/app/(user)/my-contributions/_lib/queries";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetFooter,
	SheetHeader,
	SheetTitle,
} from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { useMediaQuery } from "@/hooks/use-media-query";
import { formatDateOnly } from "@/lib/date-utils";
import { getInstitutionCategoryLabel } from "@/lib/institution-categories";

type Props = {
	institutionId: string | null;
	onClose: () => void;
};

function DetailRow({
	icon,
	label,
	children,
}: {
	icon: React.ReactNode;
	label: string;
	children: React.ReactNode;
}) {
	return (
		<div className="flex gap-3">
			<div className="mt-0.5 text-muted-foreground">{icon}</div>
			<div className="min-w-0 flex-1 space-y-1">
				<div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
					{label}
				</div>
				<div className="break-words text-sm">{children}</div>
			</div>
		</div>
	);
}

function socialLinks(submission: PendingSubmissionForOwner) {
	return [
		["Facebook", submission.socialMedia?.facebook],
		["Instagram", submission.socialMedia?.instagram],
		["Website", submission.socialMedia?.website],
	].filter((entry): entry is [string, string] => Boolean(entry[1]));
}

export function PendingSubmissionSheet({ institutionId, onClose }: Props) {
	const isDesktop = useMediaQuery("(min-width: 768px)");
	const [submission, setSubmission] =
		useState<PendingSubmissionForOwner | null>(null);
	const [isLoading, setIsLoading] = useState(false);
	const [mode, setMode] = useState<"view" | "edit">("view");
	const [reloadKey, setReloadKey] = useState(0);
	const open = !!institutionId;

	useEffect(() => {
		void reloadKey;
		if (!institutionId) {
			setSubmission(null);
			setMode("view");
			return;
		}

		let cancelled = false;
		setIsLoading(true);
		setMode("view");

		getPendingSubmissionForOwner(institutionId)
			.then((data) => {
				if (cancelled) return;
				setSubmission(data);
				if (!data) {
					toast.error("Submission tidak dijumpai", {
						description:
							"Submission ini mungkin telah disemak atau bukan milik anda.",
					});
				}
			})
			.catch((error) => {
				console.error("Failed to load pending submission:", error);
				if (!cancelled) {
					toast.error("Ralat", {
						description: "Gagal memuatkan submission. Sila cuba lagi.",
					});
				}
			})
			.finally(() => {
				if (!cancelled) setIsLoading(false);
			});

		return () => {
			cancelled = true;
		};
	}, [institutionId, reloadKey]);

	const reload = useCallback(() => setReloadKey((key) => key + 1), []);

	const handleOpenChange = useCallback(
		(isOpen: boolean) => {
			if (!isOpen) onClose();
		},
		[onClose],
	);

	const handleSaved = useCallback(() => {
		setMode("view");
		reload();
	}, [reload]);

	if (!open) return null;

	const links = submission ? socialLinks(submission) : [];

	return (
		<Sheet open={open} onOpenChange={handleOpenChange}>
			<SheetContent
				side={isDesktop ? "right" : "bottom"}
				className={
					isDesktop
						? "w-full overflow-y-auto sm:max-w-xl"
						: "max-h-[92vh] overflow-y-auto"
				}
			>
				<SheetHeader>
					<SheetTitle>
						{mode === "edit" ? "Edit Submission" : "Submission Pending"}
					</SheetTitle>
					<SheetDescription>
						{mode === "edit"
							? "Kemaskini maklumat submission anda. Ia masih menunggu semakan."
							: "Butiran submission anda yang masih dalam semakan."}
					</SheetDescription>
				</SheetHeader>

				{isLoading || !submission ? (
					<div className="flex items-center justify-center py-12">
						{isLoading ? (
							<Spinner size="medium" />
						) : (
							<p className="text-sm text-muted-foreground">
								Submission tidak dijumpai.
							</p>
						)}
					</div>
				) : mode === "edit" ? (
					<div className="py-6">
						<InstitutionEditForm
							initialValues={submission}
							onSave={(formData) =>
								updatePendingInstitution(
									Number.parseInt(submission.id, 10),
									submission.version,
									formData,
								)
							}
							onSuccess={handleSaved}
							onStale={handleSaved}
							onCancel={() => setMode("view")}
						/>
					</div>
				) : (
					<>
						<div className="space-y-6 py-6">
							<div className="flex items-start justify-between gap-3">
								<div className="min-w-0">
									<h3 className="break-words text-lg font-semibold leading-snug">
										{submission.name}
									</h3>
									<p className="mt-1 text-sm text-muted-foreground">
										{getInstitutionCategoryLabel(submission.category)} ·{" "}
										{submission.city}, {submission.state}
									</p>
								</div>
								<Badge
									variant="secondary"
									className="shrink-0 bg-amber-500/15 text-amber-800 dark:text-amber-300"
								>
									<Clock className="mr-1 h-3.5 w-3.5" />
									Pending
								</Badge>
							</div>

							<div className="flex justify-center rounded-lg border border-border/70 bg-muted/40 p-4">
								{submission.qrImage ? (
									<div className="relative aspect-square w-full max-w-[220px] overflow-hidden rounded-md border bg-background">
										<Image
											unoptimized
											src={submission.qrImage}
											alt={`QR ${submission.name}`}
											fill
											sizes="220px"
											className="object-contain"
										/>
									</div>
								) : (
									<div className="flex aspect-square w-full max-w-[220px] flex-col items-center justify-center gap-2 rounded-md border border-dashed text-muted-foreground">
										<ImageOff className="h-8 w-8" />
										<span className="text-xs">Tiada gambar QR</span>
									</div>
								)}
							</div>

							<div className="space-y-4 rounded-lg border border-border/70 p-4">
								<DetailRow icon={<MapPin className="h-4 w-4" />} label="Lokasi">
									{submission.address ||
										`${submission.city}, ${submission.state}`}
								</DetailRow>

								<DetailRow
									icon={<Clock className="h-4 w-4" />}
									label="Dihantar pada"
								>
									{submission.createdAt
										? formatDateOnly(submission.createdAt)
										: "—"}
								</DetailRow>

								<DetailRow
									icon={<StickyNote className="h-4 w-4" />}
									label="Info tambahan"
								>
									{submission.contributorRemarks?.trim() ? (
										<span className="whitespace-pre-wrap">
											{submission.contributorRemarks}
										</span>
									) : (
										<span className="text-muted-foreground">
											Tiada info tambahan.
										</span>
									)}
								</DetailRow>

								<DetailRow icon={<Link2 className="h-4 w-4" />} label="Pautan">
									{submission.sourceUrl || links.length > 0 ? (
										<div className="space-y-1.5">
											{submission.sourceUrl && (
												<a
													href={submission.sourceUrl}
													target="_blank"
													rel="noopener noreferrer"
													className="flex items-center gap-1.5 text-primary underline-offset-4 hover:underline"
												>
													<span className="truncate">Sumber asal</span>
													<ExternalLink className="h-3.5 w-3.5 shrink-0" />
												</a>
											)}
											{links.map(([label, href]) => (
												<a
													key={label}
													href={href}
													target="_blank"
													rel="noopener noreferrer"
													className="flex items-center gap-1.5 text-primary underline-offset-4 hover:underline"
												>
													<span className="truncate">{label}</span>
													<ExternalLink className="h-3.5 w-3.5 shrink-0" />
												</a>
											))}
										</div>
									) : (
										<span className="text-muted-foreground">Tiada pautan.</span>
									)}
								</DetailRow>
							</div>
						</div>

						<SheetFooter className="gap-2 sm:gap-2">
							<Button
								type="button"
								variant="outline"
								onClick={() => onClose()}
								className="h-11"
							>
								Tutup
							</Button>
							<Button
								type="button"
								onClick={() => setMode("edit")}
								className="h-11 gap-2"
							>
								<Pencil className="h-4 w-4" />
								Edit submission
							</Button>
						</SheetFooter>
					</>
				)}
			</SheetContent>
		</Sheet>
	);
}
