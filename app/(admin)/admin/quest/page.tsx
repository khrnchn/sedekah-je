import { AdminLayout } from "@/components/layout/admin-layout";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { getPendingExistingQuestAttempts } from "./_lib/queries";
import { QuestAttemptsTable } from "./quest-attempts-table";

export default async function QuestAttemptsPage() {
	const attempts = await getPendingExistingQuestAttempts();

	return (
		<SidebarProvider>
			<AppSidebar variant="inset" />
			<SidebarInset>
				<AdminLayout
					title="Quest attempts"
					description="Hunters matched these mosques to listings already on sedekah.je"
					breadcrumbs={[
						{ label: "Dashboard", href: "/admin/dashboard" },
						{ label: "Quest attempts" },
					]}
				>
					<QuestAttemptsTable attempts={attempts} />
				</AdminLayout>
			</SidebarInset>
		</SidebarProvider>
	);
}
