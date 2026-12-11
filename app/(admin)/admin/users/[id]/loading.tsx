import { AdminLayout } from "@/components/layout/admin-layout";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";

export default function UserDetailLoading() {
	return (
		<SidebarProvider>
			<AppSidebar variant="inset" />
			<SidebarInset>
				<AdminLayout
					breadcrumbs={[
						{ label: "Dashboard", href: "/admin/dashboard" },
						{ label: "Users", href: "/admin/users" },
						{ label: "Loading..." },
					]}
					title="Loading..."
					description="Account details and institution contributions"
				>
					<div className="space-y-6">
						<Card>
							<CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
								<div className="space-y-2">
									<Skeleton className="h-5 w-24" />
									<Skeleton className="h-4 w-64" />
								</div>
								<Skeleton className="h-9 w-36 rounded-md" />
							</CardHeader>
							<CardContent>
								<div className="grid gap-4 sm:grid-cols-2">
									{Array.from({ length: 4 }).map((_, index) => (
										<div key={index} className="space-y-2">
											<Skeleton className="h-4 w-16" />
											<Skeleton className="h-5 w-48" />
										</div>
									))}
								</div>
							</CardContent>
						</Card>

						<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
							{Array.from({ length: 4 }).map((_, index) => (
								<Card key={index}>
									<CardHeader className="p-5 pb-2">
										<Skeleton className="h-4 w-16" />
									</CardHeader>
									<CardContent className="p-5 pt-0">
										<Skeleton className="h-7 w-10" />
									</CardContent>
								</Card>
							))}
						</div>

						<Card>
							<CardHeader className="space-y-2">
								<Skeleton className="h-5 w-48" />
								<Skeleton className="h-4 w-72" />
							</CardHeader>
							<CardContent className="space-y-2">
								{Array.from({ length: 10 }).map((_, index) => (
									<Skeleton key={index} className="h-12 w-full rounded-md" />
								))}
							</CardContent>
						</Card>
					</div>
				</AdminLayout>
			</SidebarInset>
		</SidebarProvider>
	);
}
