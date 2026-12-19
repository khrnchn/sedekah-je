import type { ReactNode } from "react";
import { AdminLayout } from "@/components/layout/admin-layout";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
export function InboxShell({ children }: { children: ReactNode }) {
	return (
		<SidebarProvider>
			<AppSidebar variant="inset" />
			<SidebarInset>
				<AdminLayout
					title="Suggestions"
					description="Review suggestions from sedekah.je users."
					breadcrumbs={[
						{ label: "Dashboard", href: "/admin/dashboard" },
						{ label: "Suggestions" },
					]}
				>
					{children}
				</AdminLayout>
			</SidebarInset>
		</SidebarProvider>
	);
}
