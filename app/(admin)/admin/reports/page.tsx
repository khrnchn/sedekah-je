import Link from "next/link";
import { AdminLayout } from "@/components/layout/admin-layout";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { Button } from "@/components/ui/button";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import {
	type QrReportStatus,
	qrReportStatuses,
} from "@/lib/features/qr-report/reasons";
import { getQrReports, QR_REPORTS_PAGE_SIZE } from "./_lib/queries";
import { ReportsTable } from "./reports-table";

const statusTabs: { value: QrReportStatus; label: string }[] = [
	{ value: "open", label: "Terbuka" },
	{ value: "resolved", label: "Selesai" },
	{ value: "dismissed", label: "Diabaikan" },
];

function parseStatus(value: string | string[] | undefined): QrReportStatus {
	const raw = Array.isArray(value) ? value[0] : value;
	return qrReportStatuses.includes(raw as QrReportStatus)
		? (raw as QrReportStatus)
		: "open";
}

function parseBefore(value: string | string[] | undefined) {
	const raw = Array.isArray(value) ? value[0] : value;
	const parsed = Number.parseInt(raw ?? "", 10);
	return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

export default async function ReportsPage(props: {
	searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
	const searchParams = await props.searchParams;
	const status = parseStatus(searchParams.status);
	const before = parseBefore(searchParams.before);
	const reports = await getQrReports(status, before);
	const oldestId = reports.at(-1)?.id;
	const olderHref =
		reports.length === QR_REPORTS_PAGE_SIZE && oldestId
			? `/admin/reports?status=${status}&before=${oldestId}`
			: null;

	return (
		<SidebarProvider>
			<AppSidebar variant="inset" />
			<SidebarInset>
				<AdminLayout
					title="Laporan QR"
					description="Laporan masalah kod QR daripada orang awam"
					breadcrumbs={[
						{ label: "Dashboard", href: "/admin/dashboard" },
						{ label: "Laporan QR" },
					]}
				>
					<div className="space-y-4">
						<div className="flex flex-wrap gap-2">
							{statusTabs.map((tab) => (
								<Button
									key={tab.value}
									asChild
									size="sm"
									variant={status === tab.value ? "default" : "outline"}
								>
									<Link href={`/admin/reports?status=${tab.value}`}>
										{tab.label}
									</Link>
								</Button>
							))}
						</div>
						<ReportsTable
							reports={reports}
							status={status}
							latestHref={
								before ? `/admin/reports?status=${status}` : undefined
							}
						/>
						{reports.length > 0 && (before || olderHref) && (
							<div className="flex flex-wrap items-center justify-center gap-2">
								{before && (
									<Button asChild variant="outline" size="sm">
										<Link href={`/admin/reports?status=${status}`}>
											Kembali ke terbaru
										</Link>
									</Button>
								)}
								{olderHref && (
									<Button asChild variant="outline" size="sm">
										<Link href={olderHref}>Laporan lebih lama</Link>
									</Button>
								)}
							</div>
						)}
					</div>
				</AdminLayout>
			</SidebarInset>
		</SidebarProvider>
	);
}
