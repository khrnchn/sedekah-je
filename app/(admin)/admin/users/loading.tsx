import { AdminLayout } from "@/components/layout/admin-layout";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";

const columnWidths = ["w-40", "w-16", "w-24", "w-36"];

export default function UsersLoading() {
	return (
		<SidebarProvider>
			<AppSidebar variant="inset" />
			<SidebarInset>
				<AdminLayout
					breadcrumbs={[
						{ label: "Dashboard", href: "/admin/dashboard" },
						{ label: "Users" },
					]}
					title="User Management"
					description="Search accounts, review their contributions, and manage access."
				>
					<div className="space-y-4">
						<div className="flex flex-wrap items-center gap-2">
							<Skeleton className="h-8 w-[150px] lg:w-[250px]" />
							<Skeleton className="h-8 w-[140px]" />
							<Skeleton className="h-8 w-[180px]" />
						</div>

						<div className="rounded-lg border">
							<div className="border-b p-4">
								<div className="flex items-center justify-between gap-4">
									{columnWidths.map((width, index) => (
										<Skeleton key={index} className={`h-4 ${width}`} />
									))}
								</div>
							</div>

							<div className="divide-y">
								{Array.from({ length: 10 }).map((_, rowIndex) => (
									<div
										key={rowIndex}
										className="flex items-center justify-between gap-4 p-4"
									>
										{columnWidths.map((width, columnIndex) => (
											<Skeleton key={columnIndex} className={`h-4 ${width}`} />
										))}
									</div>
								))}
							</div>
						</div>

						<div className="flex items-center justify-between">
							<Skeleton className="h-4 w-48" />
							<div className="flex items-center gap-2">
								<Skeleton className="h-8 w-20" />
								<Skeleton className="h-8 w-8" />
								<Skeleton className="h-8 w-8" />
								<Skeleton className="h-8 w-8" />
								<Skeleton className="h-8 w-20" />
							</div>
						</div>
					</div>
				</AdminLayout>
			</SidebarInset>
		</SidebarProvider>
	);
}
