import { headers } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import type * as React from "react";

import { auth } from "@/auth";
import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarGroup,
	SidebarGroupContent,
	SidebarHeader,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
} from "@/components/ui/sidebar";
import { NavInstitutions } from "./nav-institutions";
import { NavMain } from "./nav-main";
import { NavUser } from "./nav-user";
import {
	AsyncApprovedBadge,
	AsyncBankAccountsBadge,
	AsyncClaimsBadge,
	AsyncPendingBadge,
	AsyncQuestAttemptsBadge,
	AsyncRejectedBadge,
	AsyncReportsBadge,
	AsyncSuggestionsBadge,
	AsyncUsersBadge,
} from "./sidebar-badges";
import { SidebarThemeToggle } from "./sidebar-theme-toggle";

const data = {
	navMain: [
		{
			title: "Dashboard",
			url: "/admin/dashboard",
			icon: "LayoutDashboard",
		},
		{
			title: "Homepage",
			url: "/",
			icon: "Home",
		},
		{
			title: "Email Templates",
			url: "/admin/email-templates",
			icon: "Mail",
			group: "Manage",
		},
		{
			title: "Suggestions",
			url: "/admin/cadangan",
			icon: "MessageCircle",
			group: "Manage",
		},
		{
			title: "Partners",
			url: "/admin/partners",
			icon: "Users",
			group: "Manage",
		},
		{
			title: "Users",
			url: "/admin/users",
			icon: "Users",
			group: "Manage",
			items: [
				{
					title: "Directory",
					url: "/admin/users/directory",
				},
				{
					title: "Admins",
					url: "/admin/users/admins",
				},
				{
					title: "Invitations",
					url: "/admin/users/invitations",
				},
			],
		},
		{
			title: "Analytics",
			url: "https://us.posthog.com/project/797551/dashboard/2469068",
			icon: "BarChart",
			external: true,
			group: "Campaign",
		},
		{
			title: "Ramadhan",
			url: "/admin/ramadhan",
			icon: "Moon",
			group: "Campaign",
		},
		{
			title: "Friday",
			url: "/admin/friday",
			icon: "Heart",
			group: "Campaign",
		},
		{
			title: "Threads",
			url: "/admin/threads",
			icon: "MessageCircle",
			group: "Campaign",
		},
		{
			title: "Blog",
			url: "/admin/blog",
			icon: "FileText",
			group: "Campaign",
		},
	],
	institutions: [
		{
			name: "Pending Review",
			url: "/admin/institutions/pending",
			icon: "Clock",
		},
		{
			name: "Approved",
			url: "/admin/institutions/approved",
			icon: "CheckCircle",
		},
		{
			name: "Rejected",
			url: "/admin/institutions/rejected",
			icon: "XCircle",
		},
		{
			name: "Claims",
			url: "/admin/claim-requests",
			icon: "User",
		},
		{
			name: "Laporan QR",
			url: "/admin/reports",
			icon: "Flag",
		},
		{
			name: "Akaun Bank",
			url: "/admin/bank-accounts",
			icon: "Landmark",
		},
		{
			name: "Quest attempts",
			url: "/admin/quest",
			icon: "MapPin",
		},
	],
};

export async function AppSidebar({
	...props
}: React.ComponentProps<typeof Sidebar>) {
	// Get current user session (this will be fast due to caching)
	const headersList = await headers();
	const session = await auth.api.getSession({
		headers: headersList,
	});
	const currentUser = {
		name: session?.user?.name || "Admin",
		email: session?.user?.email || "admin@sedekah.je",
		avatar: session?.user?.image || "/avatars/admin.jpg",
	};
	// Map institutions with async badge components
	const institutionsWithBadge = data.institutions.map((item) => {
		let badgeComponent: React.ReactNode = null;

		if (item.name === "Pending Review") {
			badgeComponent = <AsyncPendingBadge />;
		} else if (item.name === "Approved") {
			badgeComponent = <AsyncApprovedBadge />;
		} else if (item.name === "Rejected") {
			badgeComponent = <AsyncRejectedBadge />;
		} else if (item.name === "Claims") {
			badgeComponent = <AsyncClaimsBadge />;
		} else if (item.name === "Laporan QR") {
			badgeComponent = <AsyncReportsBadge />;
		} else if (item.name === "Akaun Bank") {
			badgeComponent = <AsyncBankAccountsBadge />;
		} else if (item.name === "Quest attempts") {
			badgeComponent = <AsyncQuestAttemptsBadge />;
		}

		return {
			...item,
			badgeComponent,
		};
	});

	// Map nav main with async badge components
	const navMainWithBadges = data.navMain.map((item) => {
		if (item.title === "Users") {
			return {
				...item,
				badgeComponent: <AsyncUsersBadge />,
			};
		}
		if (item.title === "Suggestions") {
			return {
				...item,
				badgeComponent: <AsyncSuggestionsBadge />,
			};
		}
		return item;
	});
	return (
		<Sidebar collapsible="offcanvas" {...props}>
			<SidebarHeader>
				<SidebarMenu>
					<SidebarMenuItem>
						<SidebarMenuButton asChild className="h-10 p-1.5">
							<Link
								href="/admin/dashboard"
								className="flex min-w-0 items-center gap-2.5"
							>
								<Image
									src="/masjid.svg"
									alt=""
									width={28}
									height={28}
									priority
									className="size-7 shrink-0"
								/>
								<span className="whitespace-nowrap text-lg font-extrabold tracking-[-0.035em] text-foreground">
									sedekah<span className="text-primary">.je</span>
								</span>
								<span className="whitespace-nowrap text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
									Admin
								</span>
							</Link>
						</SidebarMenuButton>
					</SidebarMenuItem>
				</SidebarMenu>
			</SidebarHeader>
			<SidebarContent>
				<NavMain items={navMainWithBadges} />
				<NavInstitutions items={institutionsWithBadge} />
				<SidebarGroup className="mt-auto">
					<SidebarGroupContent>
						<SidebarMenu>
							<SidebarThemeToggle />
						</SidebarMenu>
					</SidebarGroupContent>
				</SidebarGroup>
			</SidebarContent>
			<SidebarFooter>
				<NavUser user={currentUser} />
			</SidebarFooter>
		</Sidebar>
	);
}
