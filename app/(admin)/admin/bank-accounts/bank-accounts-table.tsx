"use client";

import { Check, X } from "lucide-react";
import Link from "next/link";
import { useActionState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { banks } from "@/lib/banks";
import { formatDateTime } from "@/lib/date-utils";
import {
	approveBankAccount,
	type BankAccountReviewState,
	rejectBankAccount,
} from "@/lib/features/bank-account/admin-actions";
import { normalizeInstitutionCategory } from "@/lib/institution-categories";
import type { BankAccountRow } from "./_lib/queries";

type Props = {
	accounts: BankAccountRow[];
	status: "pending" | "approved" | "rejected";
};

async function rejectWithToast(formData: FormData) {
	await rejectBankAccount(formData);
	toast.success("Akaun bank ditolak.");
}

function PendingRow({ row }: { row: BankAccountRow }) {
	// Toast inside the action: on success the revalidated page drops this row,
	// so an effect watching the returned state would never run.
	const [, formAction, pending] = useActionState<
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

	return (
		<TableRow>
			<TableCell className="whitespace-normal">
				<Link
					href={`/${normalizeInstitutionCategory(row.institutionCategory)}/${row.institutionSlug}`}
					target="_blank"
					className="font-medium text-foreground underline-offset-4 hover:underline"
				>
					{row.institutionName}
				</Link>
			</TableCell>
			<TableCell>
				<form action={formAction} className="grid min-w-[220px] gap-2">
					<input type="hidden" name="id" value={row.id} />
					<select
						name="bankId"
						defaultValue={row.bankId}
						className="h-9 rounded-md border border-input bg-card px-2 text-sm"
					>
						{banks.map((bank) => (
							<option key={bank.id} value={bank.id}>
								{bank.name}
							</option>
						))}
					</select>
					<Input
						name="accountNumber"
						defaultValue={row.accountNumber}
						inputMode="numeric"
						autoComplete="off"
						aria-label="Nombor akaun"
					/>
					<Input
						name="accountHolder"
						defaultValue={row.accountHolder}
						autoComplete="off"
						aria-label="Nama pemegang akaun"
					/>
					<Input
						name="purpose"
						defaultValue={row.purpose ?? ""}
						autoComplete="off"
						placeholder="Tujuan (pilihan)"
						aria-label="Tujuan"
					/>
					<Input
						name="adminNotes"
						defaultValue={row.adminNotes ?? ""}
						autoComplete="off"
						placeholder="Nota admin"
						aria-label="Nota admin"
					/>
					<div className="flex flex-wrap gap-2">
						<Button
							type="submit"
							size="sm"
							className="gap-1.5"
							disabled={pending}
						>
							<Check className="size-3.5" aria-hidden />
							Luluskan
						</Button>
						<Button
							type="submit"
							size="sm"
							variant="outline"
							className="gap-1.5"
							formAction={rejectWithToast}
						>
							<X className="size-3.5" aria-hidden />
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
					{row.evidenceImage && (
						<a
							href={row.evidenceImage}
							target="_blank"
							rel="noopener noreferrer"
							className="inline-block"
						>
							{/* oxlint-disable-next-line nextjs/no-img-element -- Uploaded evidence thumbnail; optimization adds nothing. */}
							<img
								src={row.evidenceImage}
								alt="Bukti gambar"
								className="size-12 rounded object-cover"
							/>
						</a>
					)}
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

export function BankAccountsTable({ accounts, status }: Props) {
	if (accounts.length === 0) {
		return (
			<div className="rounded-xl border border-dashed border-border p-10 text-center">
				<p className="text-sm font-medium text-foreground">
					{status === "pending" ? "Tiada akaun menunggu." : "Tiada rekod."}
				</p>
				<p className="mt-1 text-sm text-muted-foreground">
					Maklumat akaun bank yang dihantar melalui halaman institusi akan
					muncul di sini.
				</p>
			</div>
		);
	}

	return (
		<div className="overflow-hidden rounded-xl border border-border bg-card">
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>Institusi</TableHead>
						<TableHead>Akaun</TableHead>
						<TableHead>Bukti</TableHead>
						<TableHead>Penghantar</TableHead>
						<TableHead>Tarikh</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{accounts.map((row) =>
						status === "pending" ? (
							<PendingRow key={row.id} row={row} />
						) : (
							<TableRow key={row.id}>
								<TableCell className="whitespace-normal">
									<Link
										href={`/${normalizeInstitutionCategory(row.institutionCategory)}/${row.institutionSlug}`}
										target="_blank"
										className="font-medium text-foreground underline-offset-4 hover:underline"
									>
										{row.institutionName}
									</Link>
								</TableCell>
								<TableCell className="whitespace-normal">
									<p className="text-sm font-medium text-foreground">
										{banks.find((bank) => bank.id === row.bankId)?.name ??
											row.bankId}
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
									{status === "approved" && (
										<form
											action={rejectWithToast}
											className="mt-2 flex flex-wrap items-end gap-2"
										>
											<input type="hidden" name="id" value={row.id} />
											<Input
												name="adminNotes"
												defaultValue={row.adminNotes ?? ""}
												autoComplete="off"
												placeholder="Sebab menolak"
												aria-label="Sebab menolak"
												className="h-9 max-w-[180px]"
											/>
											<Button
												type="submit"
												size="sm"
												variant="outline"
												className="gap-1.5"
											>
												<X className="size-3.5" aria-hidden />
												Tolak
											</Button>
										</form>
									)}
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
											<a
												href={row.evidenceImage}
												target="_blank"
												rel="noopener noreferrer"
												className="inline-block"
											>
												{/* oxlint-disable-next-line nextjs/no-img-element -- Uploaded evidence thumbnail; optimization adds nothing. */}
												<img
													src={row.evidenceImage}
													alt="Bukti gambar"
													className="size-12 rounded object-cover"
												/>
											</a>
										)}
									</div>
								</TableCell>
								<TableCell className="text-sm text-muted-foreground">
									{row.submitterName || row.submitterEmail || "-"}
								</TableCell>
								<TableCell className="whitespace-nowrap text-sm text-muted-foreground">
									{formatDateTime(row.createdAt)}
								</TableCell>
							</TableRow>
						),
					)}
				</TableBody>
			</Table>
		</div>
	);
}
