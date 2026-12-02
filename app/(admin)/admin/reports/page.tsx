import Link from "next/link";
import { AdminLayout } from "@/components/layout/admin-layout";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { Button } from "@/components/ui/button";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import {
	type QrReportStatus,
	qrReportStatuses,
} from "@/lib/features/qr-report/reasons";
import { getQrReports } from "./_lib/queries";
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

export default async function ReportsPage(props: {
	searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
	const searchParams = await props.searchParams;
	const status = parseStatus(searchParams.status);
	const reports = await getQrReports(status);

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
						<ReportsTable reports={reports} status={status} />
					</div>
				</AdminLayout>
			</SidebarInset>
		</SidebarProvider>
	);
}
