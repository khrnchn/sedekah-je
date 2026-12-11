import { Check, Pencil, X } from "lucide-react";
import Link from "next/link";
import { TableEmptyState } from "@/components/table-empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { formatDateTime } from "@/lib/date-utils";
import {
	dismissQrReport,
	resolveQrReport,
} from "@/lib/features/qr-report/admin-actions";
import type { QrReportStatus } from "@/lib/features/qr-report/reasons";
import { qrReportReasonLabels } from "@/lib/features/qr-report/reasons";
import { normalizeInstitutionCategory } from "@/lib/institution-categories";
import type { QrReportRow } from "./_lib/queries";

type Props = {
	latestHref?: string;
	reports: QrReportRow[];
	status: QrReportStatus;
};

function editHref(report: QrReportRow) {
	if (report.institutionStatus === "approved") {
		return `/admin/institutions/approved/${report.institutionId}`;
	}
	if (report.institutionStatus === "pending") {
		return `/admin/institutions/pending/${report.institutionId}`;
	}
	return null;
}

function EditInstitutionButton({ report }: { report: QrReportRow }) {
	const href = editHref(report);

	if (!href) {
		return (
			<span className="text-xs text-muted-foreground">Institusi ditolak</span>
		);
	}

	return (
		<Button asChild variant="outline" size="sm" className="gap-1.5">
			<Link href={href}>
				<Pencil className="size-3.5" aria-hidden />
				Edit
			</Link>
		</Button>
	);
}

export function ReportsTable({ reports, status, latestHref }: Props) {
	if (reports.length === 0) {
		return (
			<TableEmptyState
				title={
					latestHref
						? "Tiada laporan lebih lama."
						: status === "open"
							? "Tiada laporan terbuka."
							: "Tiada laporan."
				}
				description={
					latestHref
						? undefined
						: "Laporan yang dihantar melalui halaman institusi akan muncul di sini."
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

	return (
		<div className="overflow-hidden rounded-xl border border-border bg-card">
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>Institusi</TableHead>
						<TableHead>Masalah</TableHead>
						<TableHead>Butiran</TableHead>
						<TableHead>Pelapor</TableHead>
						<TableHead>Tarikh</TableHead>
						{status === "open" && (
							<TableHead className="text-right">Tindakan</TableHead>
						)}
						<TableHead className="text-right">Edit</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{reports.map((report) => (
						<TableRow key={report.id}>
							<TableCell>
								<Link
									href={`/${normalizeInstitutionCategory(report.institutionCategory)}/${report.institutionSlug}`}
									target="_blank"
									className="font-medium text-foreground underline-offset-4 hover:underline"
								>
									{report.institutionName}
								</Link>
							</TableCell>
							<TableCell>
								<Badge variant="secondary" className="whitespace-normal">
									{qrReportReasonLabels[
										report.reason as keyof typeof qrReportReasonLabels
									] ?? report.reason}
								</Badge>
							</TableCell>
							<TableCell className="max-w-[280px]">
								{report.bankAccountLabel && (
									<Link
										href="/admin/bank-accounts?status=approved"
										className="mb-1 block text-sm font-medium text-foreground underline-offset-4 hover:underline"
									>
										Akaun: {report.bankAccountLabel}
									</Link>
								)}
								{report.note ? (
									<p className="whitespace-pre-wrap text-sm text-muted-foreground">
										{report.note}
									</p>
								) : (
									<span className="text-sm text-muted-foreground">-</span>
								)}
							</TableCell>
							<TableCell className="text-sm text-muted-foreground">
								{report.reporterName || report.reporterEmail || "Tanpa nama"}
							</TableCell>
							<TableCell className="whitespace-nowrap text-sm text-muted-foreground">
								{formatDateTime(report.createdAt)}
							</TableCell>
							{status === "open" && (
								<TableCell>
									<div className="flex justify-end gap-2">
										<form action={resolveQrReport}>
											<input type="hidden" name="reportId" value={report.id} />
											<Button type="submit" size="sm" className="gap-1.5">
												<Check className="size-3.5" aria-hidden />
												Selesai
											</Button>
										</form>
										<form action={dismissQrReport}>
											<input type="hidden" name="reportId" value={report.id} />
											<Button
												type="submit"
												size="sm"
												variant="outline"
												className="gap-1.5"
											>
												<X className="size-3.5" aria-hidden />
												Abaikan
											</Button>
										</form>
									</div>
								</TableCell>
							)}
							<TableCell className="text-right">
								<EditInstitutionButton report={report} />
							</TableCell>
						</TableRow>
					))}
				</TableBody>
			</Table>
		</div>
	);
}
