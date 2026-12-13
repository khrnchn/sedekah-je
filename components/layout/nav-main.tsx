"use client";

import {
	BarChart,
	Building,
	FileText,
	Heart,
	Home,
	LayoutDashboard,
	type LucideIcon,
	Mail,
	MessageCircle,
	Moon,
	Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import {
	SidebarGroup,
	SidebarGroupContent,
	SidebarGroupLabel,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
} from "@/components/ui/sidebar";

const iconMap: Record<string, LucideIcon> = {
	LayoutDashboard,
	Mail,
	Building,
	Users,
	BarChart,
	Moon,
	Heart,
	Home,
	MessageCircle,
	FileText,
};

function isPathActive(pathname: string, url: string) {
	if (url === "/") return pathname === "/";
	return pathname === url || pathname.startsWith(`${url}/`);
}

export function NavMain({
	items,
}: {
	items: {
		title: string;
		url: string;
		icon?: string;
		external?: boolean;
		group?: string;
		items?: {
			title: string;
			url: string;
			badge?: number;
			badgeVariant?:
				| "default"
				| "secondary"
				| "destructive"
				| "outline"
				| "success";
		}[];
		badge?: number;
		badgeVariant?:
			| "default"
			| "secondary"
			| "destructive"
			| "outline"
			| "success";
		badgeComponent?: React.ReactNode;
	}[];
}) {
	const pathname = usePathname();
	const topLevelItems = items.filter((item) => !item.group);
	const groupedItems = items.reduce<Record<string, (typeof items)[number][]>>(
		(acc, item) => {
			if (!item.group) return acc;
			if (!acc[item.group]) {
				acc[item.group] = [];
			}
			acc[item.group].push(item);
			return acc;
		},
		{},
	);

	const renderItems = (menuItems: typeof items) => (
		<SidebarMenu>
			{menuItems.map((item) => {
				const IconComponent = item.icon ? iconMap[item.icon] : null;
				const isActive = !item.external && isPathActive(pathname, item.url);
				return (
					<SidebarMenuItem key={item.title}>
						<SidebarMenuButton asChild tooltip={item.title} isActive={isActive}>
							{item.external ? (
								<a href={item.url} target="_blank" rel="noopener noreferrer">
									{IconComponent && <IconComponent />}
									<span>{item.title}</span>
									{item.badgeComponent ||
										(item.badge && item.badge > 0 && (
											<Badge
												variant={
													item.badgeVariant === "success"
														? "default"
														: item.badgeVariant || "destructive"
												}
												className={
													item.badgeVariant === "success"
														? "bg-primary text-primary-foreground duration-200 ease-linear hover:bg-primary/90"
														: ""
												}
											>
												{item.badge}
											</Badge>
										))}
								</a>
							) : (
								<Link href={item.url}>
									{IconComponent && <IconComponent />}
									<span>{item.title}</span>
									{item.badgeComponent ||
										(item.badge && item.badge > 0 && (
											<Badge
												variant={
													item.badgeVariant === "success"
														? "default"
														: item.badgeVariant || "destructive"
												}
												className={
													item.badgeVariant === "success"
														? "bg-primary text-primary-foreground duration-200 ease-linear hover:bg-primary/90"
														: ""
												}
											>
												{item.badge}
											</Badge>
										))}
								</Link>
							)}
						</SidebarMenuButton>
					</SidebarMenuItem>
				);
			})}
		</SidebarMenu>
	);

	return (
		<SidebarGroup>
			<SidebarGroupContent className="flex flex-col gap-2">
				{renderItems(topLevelItems)}
				{Object.entries(groupedItems).map(([groupName, groupMenuItems]) => (
					<div key={groupName} className="space-y-1">
						<SidebarGroupLabel>{groupName}</SidebarGroupLabel>
						{renderItems(groupMenuItems)}
					</div>
				))}
			</SidebarGroupContent>
		</SidebarGroup>
	);
}
