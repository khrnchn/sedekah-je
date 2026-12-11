import Link from "next/link";
import { AdminLayout } from "@/components/layout/admin-layout";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { Button } from "@/components/ui/button";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import type { BankAccountStatus } from "@/db/bank_accounts";
import {
	BANK_ACCOUNTS_PAGE_SIZE,
	getBankAccountStatusCounts,
	getBankAccounts,
} from "./_lib/queries";
import { BankAccountsTable } from "./bank-accounts-table";

const statusTabs: { value: BankAccountStatus; label: string }[] = [
	{ value: "pending", label: "Menunggu" },
	{ value: "approved", label: "Diluluskan" },
	{ value: "rejected", label: "Ditolak" },
];

function parseStatus(value: string | string[] | undefined): BankAccountStatus {
	const raw = Array.isArray(value) ? value[0] : value;
	return statusTabs.some((tab) => tab.value === raw)
		? (raw as BankAccountStatus)
		: "pending";
}

function parseBefore(value: string | string[] | undefined) {
	const raw = Array.isArray(value) ? value[0] : value;
	const parsed = Number.parseInt(raw ?? "", 10);
	return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

export default async function BankAccountsPage(props: {
	searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
	const searchParams = await props.searchParams;
	const status = parseStatus(searchParams.status);
	const before = parseBefore(searchParams.before);
	const [accounts, counts] = await Promise.all([
		getBankAccounts(status, before),
		getBankAccountStatusCounts(),
	]);
	const oldestId = accounts.at(-1)?.id;
	const olderHref =
		accounts.length === BANK_ACCOUNTS_PAGE_SIZE && oldestId
			? `/admin/bank-accounts?status=${status}&before=${oldestId}`
			: null;

	return (
		<SidebarProvider>
			<AppSidebar variant="inset" />
			<SidebarInset className="min-w-0">
				<AdminLayout
					title="Akaun Bank"
					description="Semak maklumat akaun bank yang dihantar"
					breadcrumbs={[
						{ label: "Dashboard", href: "/admin/dashboard" },
						{ label: "Akaun Bank" },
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
									<Link href={`/admin/bank-accounts?status=${tab.value}`}>
										{tab.label} ({counts[tab.value]})
									</Link>
								</Button>
							))}
						</div>
						<BankAccountsTable
							accounts={accounts}
							status={status}
							latestHref={
								before ? `/admin/bank-accounts?status=${status}` : undefined
							}
						/>
						{accounts.length > 0 && (before || olderHref) && (
							<div className="flex flex-wrap items-center justify-center gap-2">
								{before && (
									<Button asChild variant="outline" size="sm">
										<Link href={`/admin/bank-accounts?status=${status}`}>
											Kembali ke terbaru
										</Link>
									</Button>
								)}
								{olderHref && (
									<Button asChild variant="outline" size="sm">
										<Link href={olderHref}>Rekod lebih lama</Link>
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
