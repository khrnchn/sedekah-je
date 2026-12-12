import { AdminLayout } from "@/components/layout/admin-layout";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";

export default function DashboardLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	return (
		<SidebarProvider>
			<AppSidebar variant="inset" />
			<SidebarInset className="min-w-0">
				<AdminLayout title="Dashboard" breadcrumbs={[{ label: "Dashboard" }]}>
					{children}
				</AdminLayout>
			</SidebarInset>
		</SidebarProvider>
	);
}
