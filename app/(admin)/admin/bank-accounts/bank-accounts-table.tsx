"use client";

import { Check, Loader2, Pencil, X } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";
import { toast } from "sonner";
import { TableEmptyState } from "@/components/table-empty-state";
import { Badge } from "@/components/ui/badge";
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
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { banks } from "@/lib/banks";
import { formatDateTime } from "@/lib/date-utils";
import {
	approveBankAccount,
	type BankAccountReviewState,
	rejectBankAccount,
	retryBankAccountApprovalEmail,
} from "@/lib/features/bank-account/admin-actions";
import { normalizeInstitutionCategory } from "@/lib/institution-categories";
import type { BankAccountRow } from "./_lib/queries";

type Props = {
	latestHref?: string;
	accounts: BankAccountRow[];
	status: "pending" | "approved" | "rejected";
};

function bankName(bankId: string) {
	return banks.find((bank) => bank.id === bankId)?.name ?? bankId;
}

function EvidencePreview({ src }: { src: string }) {
	const [open, setOpen] = useState(false);

	return (
		<Dialog open={open} onOpenChange={setOpen}>
			<DialogTrigger asChild>
				<button type="button" className="w-fit cursor-zoom-in">
					{/* oxlint-disable-next-line nextjs/no-img-element -- Uploaded evidence image; optimization adds nothing. */}
					<img
						src={src}
						alt="Bukti gambar"
						className="size-16 rounded object-cover"
					/>
				</button>
			</DialogTrigger>
			<DialogContent className="sm:max-w-3xl">
				<DialogHeader>
					<DialogTitle>Bukti gambar</DialogTitle>
				</DialogHeader>
				{/* oxlint-disable-next-line nextjs/no-img-element -- Uploaded evidence image; optimization adds nothing. */}
				<img
					src={src}
					alt="Bukti gambar"
					className="mx-auto max-h-[80vh] w-auto object-contain"
				/>
				<DialogFooter>
					<Button asChild variant="outline">
						<a href={src} target="_blank" rel="noopener noreferrer">
							Buka dalam tab baru
						</a>
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

function PendingRow({ row }: { row: BankAccountRow }) {
	const [editing, setEditing] = useState(false);
	const [bankId, setBankId] = useState(row.bankId);
	const [accountNumber, setAccountNumber] = useState(row.accountNumber);
	const [accountHolder, setAccountHolder] = useState(row.accountHolder);
	const [purpose, setPurpose] = useState(row.purpose ?? "");

	// Toast inside the action: on success the revalidated page drops this row,
	// so an effect watching the returned state would never run.
	const [, approveAction, approvePending] = useActionState<
		BankAccountReviewState,
		FormData
	>(
		async (prev, formData) => {
			const result = await approveBankAccount(prev, formData);
			if (result.status === "success") {
				toast.success("Akaun bank diluluskan.");
			} else if (result.status === "error") {
				toast.error(result.message);
			}
			return result;
		},
		{ status: "idle" },
	);

	const [, rejectAction, rejectPending] = useActionState<
		BankAccountReviewState,
		FormData
	>(
		async (prev, formData) => {
			const result = await rejectBankAccount(prev, formData);
			if (result.status === "success") {
				toast.success("Akaun bank ditolak.");
			} else if (result.status === "error") {
				toast.error(result.message);
			}
			return result;
		},
		{ status: "idle" },
	);

	const pending = approvePending || rejectPending;

	return (
		<TableRow>
			<TableCell className="min-w-36 whitespace-normal [overflow-wrap:anywhere]">
				<Link
					href={`/${normalizeInstitutionCategory(row.institutionCategory)}/${row.institutionSlug}`}
					target="_blank"
					className="font-medium text-foreground underline-offset-4 hover:underline"
				>
					{row.institutionName}
				</Link>
				{(row.approvedForInstitution > 0 || row.sameNumberElsewhere > 0) && (
					<div className="mt-2 flex flex-wrap gap-1.5">
						{row.approvedForInstitution > 0 && (
							<Badge variant="secondary">
								Sudah ada {row.approvedForInstitution} akaun diluluskan
							</Badge>
						)}
						{row.sameNumberElsewhere > 0 && (
							<Badge variant="destructive">
								No. akaun ini digunakan di {row.sameNumberElsewhere} institusi
								lain
							</Badge>
						)}
					</div>
				)}
			</TableCell>
			<TableCell>
				<form action={approveAction} className="grid min-w-[260px] gap-3">
					<input type="hidden" name="id" value={row.id} />
					{editing ? (
						<div className="grid gap-3">
							<div className="grid gap-1.5">
								<Label htmlFor={`bank-${row.id}`}>Bank</Label>
								<Select name="bankId" value={bankId} onValueChange={setBankId}>
									<SelectTrigger id={`bank-${row.id}`}>
										<SelectValue placeholder="Pilih bank" />
									</SelectTrigger>
									<SelectContent>
										{banks.map((bank) => (
											<SelectItem key={bank.id} value={bank.id}>
												{bank.name}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
							</div>
							<div className="grid gap-1.5">
								<Label htmlFor={`account-number-${row.id}`}>Nombor akaun</Label>
								<Input
									id={`account-number-${row.id}`}
									name="accountNumber"
									value={accountNumber}
									onChange={(event) => setAccountNumber(event.target.value)}
									inputMode="numeric"
									autoComplete="off"
								/>
							</div>
							<div className="grid gap-1.5">
								<Label htmlFor={`account-holder-${row.id}`}>
									Nama pemegang akaun
								</Label>
								<Input
									id={`account-holder-${row.id}`}
									name="accountHolder"
									value={accountHolder}
									onChange={(event) => setAccountHolder(event.target.value)}
									autoComplete="off"
								/>
							</div>
							<div className="grid gap-1.5">
								<Label htmlFor={`purpose-${row.id}`}>Tujuan</Label>
								<Input
									id={`purpose-${row.id}`}
									name="purpose"
									value={purpose}
									onChange={(event) => setPurpose(event.target.value)}
									autoComplete="off"
									placeholder="Tujuan (pilihan)"
								/>
							</div>
						</div>
					) : (
						<div className="space-y-1">
							<p className="text-sm font-medium text-foreground">
								{bankName(bankId)}
							</p>
							<p className="font-mono text-sm text-foreground">
								{accountNumber}
							</p>
							<p className="text-sm text-muted-foreground">{accountHolder}</p>
							{purpose && (
								<p className="text-xs text-muted-foreground">{purpose}</p>
							)}
							<input type="hidden" name="bankId" value={bankId} />
							<input type="hidden" name="accountNumber" value={accountNumber} />
							<input type="hidden" name="accountHolder" value={accountHolder} />
							<input type="hidden" name="purpose" value={purpose} />
						</div>
					)}
					<Button
						type="button"
						variant="ghost"
						size="sm"
						className="w-fit gap-1.5 px-2"
						onClick={() => setEditing((value) => !value)}
						aria-pressed={editing}
					>
						<Pencil className="size-3.5" aria-hidden />
						Edit
					</Button>
					<div className="grid gap-1.5">
						<Label htmlFor={`admin-notes-${row.id}`}>Nota admin</Label>
						<Input
							id={`admin-notes-${row.id}`}
							name="adminNotes"
							defaultValue={row.adminNotes ?? ""}
							autoComplete="off"
							placeholder="Nota admin"
						/>
					</div>
					<div className="flex flex-wrap gap-2">
						<Button
							type="submit"
							size="sm"
							className="gap-1.5"
							disabled={pending}
						>
							{approvePending ? (
								<Loader2 className="size-3.5 animate-spin" aria-hidden />
							) : (
								<Check className="size-3.5" aria-hidden />
							)}
							Luluskan
						</Button>
						<Button
							type="submit"
							size="sm"
							variant="outline"
							className="gap-1.5"
							formAction={rejectAction}
							disabled={pending}
						>
							{rejectPending ? (
								<Loader2 className="size-3.5 animate-spin" aria-hidden />
							) : (
								<X className="size-3.5" aria-hidden />
							)}
							Tolak
						</Button>
					</div>
				</form>
			</TableCell>
			<TableCell>
				<div className="flex flex-col gap-2">
					{row.evidenceUrl && (
						<a
							href={row.evidenceUrl}
							target="_blank"
							rel="noopener noreferrer"
							className="text-sm text-foreground underline underline-offset-4"
						>
							Pautan bukti
						</a>
					)}
					{row.evidenceImage && <EvidencePreview src={row.evidenceImage} />}
				</div>
			</TableCell>
			<TableCell className="text-sm text-muted-foreground">
				{row.submitterName || row.submitterEmail || "-"}
			</TableCell>
			<TableCell className="whitespace-nowrap text-sm text-muted-foreground">
				{formatDateTime(row.createdAt)}
			</TableCell>
		</TableRow>
	);
}

function RejectApprovedDialog({ row }: { row: BankAccountRow }) {
	const [open, setOpen] = useState(false);

	// Toast inside the action: on success the revalidated page moves this row
	// out of the approved tab, so an effect watching the state would never run.
	const [, formAction, pending] = useActionState<
		BankAccountReviewState,
		FormData
	>(
		async (prev, formData) => {
			const result = await rejectBankAccount(prev, formData);
			if (result.status === "success") {
				toast.success("Akaun bank ditolak.");
				setOpen(false);
			} else if (result.status === "error") {
				toast.error(result.message);
			}
			return result;
		},
		{ status: "idle" },
	);

	return (
		<Dialog open={open} onOpenChange={(value) => !pending && setOpen(value)}>
			<DialogTrigger asChild>
				<Button
					type="button"
					size="sm"
					variant="outline"
					className="mt-2 gap-1.5 text-destructive hover:text-destructive"
				>
					<X className="size-3.5" aria-hidden />
					Tolak
				</Button>
			</DialogTrigger>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>Tolak akaun bank</DialogTitle>
					<DialogDescription>
						Akaun {bankName(row.bankId)} {row.accountNumber} untuk{" "}
						{row.institutionName} akan ditolak dan dikeluarkan daripada halaman
						institusi awam.
					</DialogDescription>
				</DialogHeader>
				<form action={formAction} className="grid gap-4">
					<input type="hidden" name="id" value={row.id} />
					<div className="grid gap-1.5">
						<Label htmlFor={`reject-reason-${row.id}`}>Sebab menolak</Label>
						<Textarea
							id={`reject-reason-${row.id}`}
							name="adminNotes"
							defaultValue={row.adminNotes ?? ""}
							placeholder="Sebab menolak"
							required
						/>
					</div>
					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={() => setOpen(false)}
							disabled={pending}
						>
							Batal
						</Button>
						<Button
							type="submit"
							variant="destructive"
							className="gap-1.5"
							disabled={pending}
						>
							{pending && (
								<Loader2 className="size-3.5 animate-spin" aria-hidden />
							)}
							Tolak
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}

const emailStatusLabels = {
	pending: "Menunggu",
	sending: "Menunggu",
	accepted: "Diterima MailerSend",
	delivered: "Dihantar",
	bounced: "Dipulangkan",
	failed: "Gagal",
	unknown: "Tidak diketahui",
};

function ApprovalEmailCell({ row }: { row: BankAccountRow }) {
	const [, action, pending] = useActionState<BankAccountReviewState, FormData>(
		async (prev, form) => {
			const result = await retryBankAccountApprovalEmail(prev, form);
			if (result.status === "success")
				toast.success("E-mel diterima oleh MailerSend.");
			if (result.status === "error") toast.error(result.message);
			return result;
		},
		{ status: "idle" },
	);

	if (!row.emailStatus)
		return <span className="text-sm text-muted-foreground">—</span>;
	return (
		<div className="grid justify-items-start gap-2">
			<Badge
				variant={
					row.emailStatus === "failed" || row.emailStatus === "bounced"
						? "destructive"
						: "secondary"
				}
			>
				{emailStatusLabels[row.emailStatus]}
			</Badge>
			{(row.emailStatus === "failed" || row.emailStatus === "unknown") &&
				row.emailAttemptToken && (
					<form action={action}>
						<input type="hidden" name="id" value={row.id} />
						<input
							type="hidden"
							name="attemptToken"
							value={row.emailAttemptToken}
						/>
						<Button
							size="sm"
							variant="outline"
							disabled={pending}
							aria-label={`Cuba semula e-mel untuk ${row.institutionName}`}
						>
							{pending ? "Menghantar…" : "Cuba semula"}
						</Button>
					</form>
				)}
		</div>
	);
}

export function BankAccountsTable({ accounts, status, latestHref }: Props) {
	if (accounts.length === 0) {
		return (
			<TableEmptyState
				title={
					latestHref
						? "Tiada rekod lebih lama."
						: status === "pending"
							? "Tiada akaun menunggu."
							: "Tiada rekod."
				}
				description={
					latestHref
						? undefined
						: "Maklumat akaun bank yang dihantar melalui halaman institusi akan muncul di sini."
				}
				action={
					latestHref && (
						<Button asChild variant="outline" size="sm">
							<Link href={latestHref}>Kembali ke terbaru</Link>
						</Button>
					)
				}
			/>
		);
	}

	/* oxlint-disable jsx-a11y/no-noninteractive-tabindex -- Keyboard users need focus to scroll the table. */
	return (
		<div
			role="region"
			aria-label="Jadual akaun bank"
			tabIndex={0}
			className="overflow-x-auto rounded-xl border border-border bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&>div]:overflow-visible"
		>
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>Institusi</TableHead>
						<TableHead>Akaun</TableHead>
						<TableHead>Bukti</TableHead>
						<TableHead>Penghantar</TableHead>
						<TableHead>Tarikh</TableHead>
						{status === "approved" && <TableHead>E-mel kelulusan</TableHead>}
					</TableRow>
				</TableHeader>
				<TableBody>
					{accounts.map((row) =>
						status === "pending" ? (
							<PendingRow key={row.id} row={row} />
						) : (
							<TableRow key={row.id}>
								<TableCell className="min-w-36 whitespace-normal [overflow-wrap:anywhere]">
									<Link
										href={`/${normalizeInstitutionCategory(row.institutionCategory)}/${row.institutionSlug}`}
										target="_blank"
										className="font-medium text-foreground underline-offset-4 hover:underline"
									>
										{row.institutionName}
									</Link>
								</TableCell>
								<TableCell className="min-w-36 whitespace-normal [overflow-wrap:anywhere]">
									<p className="text-sm font-medium text-foreground">
										{bankName(row.bankId)}
									</p>
									<p className="font-mono text-sm text-foreground">
										{row.accountNumber}
									</p>
									<p className="text-sm text-muted-foreground">
										{row.accountHolder}
									</p>
									{row.purpose && (
										<p className="text-xs text-muted-foreground">
											{row.purpose}
										</p>
									)}
									{status === "approved" && <RejectApprovedDialog row={row} />}
									{row.adminNotes && status === "rejected" && (
										<p className="mt-1 text-xs text-muted-foreground">
											Nota: {row.adminNotes}
										</p>
									)}
								</TableCell>
								<TableCell>
									<div className="flex flex-col gap-2">
										{row.evidenceUrl && (
											<a
												href={row.evidenceUrl}
												target="_blank"
												rel="noopener noreferrer"
												className="text-sm text-foreground underline underline-offset-4"
											>
												Pautan bukti
											</a>
										)}
										{row.evidenceImage && (
											<EvidencePreview src={row.evidenceImage} />
										)}
									</div>
								</TableCell>
								<TableCell className="min-w-28 whitespace-normal text-sm text-muted-foreground [overflow-wrap:anywhere]">
									{row.submitterName || row.submitterEmail || "-"}
								</TableCell>
								<TableCell className="whitespace-nowrap text-sm text-muted-foreground">
									<div>{formatDateTime(row.createdAt)}</div>
									{row.reviewedAt && (
										<div className="text-xs">
											Disemak {formatDateTime(row.reviewedAt)}
										</div>
									)}
								</TableCell>
								{status === "approved" && (
									<TableCell>
										<ApprovalEmailCell row={row} />
									</TableCell>
								)}
							</TableRow>
						),
					)}
				</TableBody>
			</Table>
		</div>
	);
}
/* oxlint-enable jsx-a11y/no-noninteractive-tabindex */
