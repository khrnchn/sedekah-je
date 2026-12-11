"use client";

import type { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import {
	buildUserDetailHref,
	type UserListParams,
} from "@/app/(admin)/admin/users/_lib/list-params";
import { Badge } from "@/components/ui/badge";
import { formatDateOnly } from "@/lib/date-utils";

export type User = {
	id: string;
	name: string | null;
	email: string;
	role: string;
	createdAt: string | Date;
	contributionStats: {
		total: number;
		pending: number;
	};
};

export function createColumns(listParams: UserListParams): ColumnDef<User>[] {
	return [
		{
			id: "user",
			header: "User",
			cell: ({ row }) => {
				const user = row.original;
				const hasName = Boolean(user.name?.trim());

				return (
					<div className="min-w-0 max-w-[260px]">
						<Link
							href={buildUserDetailHref(user.id, listParams)}
							className="block truncate font-medium underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						>
							{hasName ? user.name : user.email}
						</Link>
						{hasName && (
							<div className="truncate text-sm text-muted-foreground">
								{user.email}
							</div>
						)}
					</div>
				);
			},
		},
		{
			accessorKey: "role",
			header: "Role",
			cell: ({ row }) => {
				const role = row.original.role;
				return (
					<Badge
						variant={role === "admin" ? "default" : "secondary"}
						className="capitalize"
					>
						{role || "user"}
					</Badge>
				);
			},
		},
		{
			accessorKey: "createdAt",
			header: "Joined",
			cell: ({ row }) => <div>{formatDateOnly(row.original.createdAt)}</div>,
		},
		{
			id: "contributionStats",
			header: "Institution contributions",
			cell: ({ row }) => {
				const stats = row.original.contributionStats;
				return (
					<div className="whitespace-nowrap text-sm">
						<span className="font-medium">{stats.total} total</span>
						<span className="mx-1 text-muted-foreground">·</span>
						<span className="text-muted-foreground">
							{stats.pending} pending
						</span>
					</div>
				);
			},
		},
	];
}
