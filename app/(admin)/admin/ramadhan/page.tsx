import { AdminLayout } from "@/components/layout/admin-layout";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { CampaignManager } from "./_components/campaign-manager";
import { Dashboard } from "./_components/dashboard";
import { dashboard } from "./_lib/dashboard";
import {
	getApprovedInstitutionsForPicker,
	getCampaignForAdmin,
} from "./_lib/queries";

type Props = {
	searchParams: Promise<{ year?: string }>;
};

export default async function AdminRamadhanPage({ searchParams }: Props) {
	const params = await searchParams;
	const year = Math.min(
		Math.max(
			Number.parseInt(params?.year ?? "", 10) || new Date().getFullYear(),
			2020,
		),
		2050,
	);

	const [campaign, institutions] = await Promise.all([
		getCampaignForAdmin(year),
		getApprovedInstitutionsForPicker(),
	]);

	const editor = (
		<CampaignManager
			initialYear={year}
			initialCampaign={campaign}
			initialInstitutions={
				year === 2027
					? institutions.filter((i) => i.category === "masjid")
					: institutions
			}
		/>
	);
	return (
		<SidebarProvider>
			<AppSidebar variant="inset" />
			<SidebarInset className="min-w-0">
				<AdminLayout
					title="Kempen Ramadan — 30 Hari 30 QR"
					description="Urus kempen QR sehari untuk bulan Ramadan"
					breadcrumbs={[
						{ label: "Dashboard", href: "/admin/dashboard" },
						{ label: "Ramadan" },
					]}
				>
					{year === 2027 ? (
						<Dashboard data={await dashboard()}>{editor}</Dashboard>
					) : (
						editor
					)}
				</AdminLayout>
			</SidebarInset>
		</SidebarProvider>
	);
}
