"use client";

import type { ColumnDef } from "@tanstack/react-table";
import type { ReactNode } from "react";
import { ReusableDataTable } from "@/components/reusable-data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogTrigger,
	DialogContent,
	DialogHeader,
	DialogTitle,
	DialogDescription,
} from "@/components/ui/dialog";
import type { listPartnerApplications } from "@/lib/features/partners/store";

type Application = Pick<
	Awaited<ReturnType<typeof listPartnerApplications>>[number],
	"id" | "organization" | "app" | "email" | "status" | "monthlyVolume"
> & { details: ReactNode };

const statusVariants = {
	unverified: "outline",
	pending: "warning",
	approved: "success",
	rejected: "secondary",
} as const;

const columns: ColumnDef<Application>[] = [
	{
		accessorKey: "organization",
		header: "Organization",
		enableHiding: false,
		cell: ({ row: { original: partner } }) => (
			<div className="min-w-32 max-w-xs whitespace-normal font-medium [overflow-wrap:anywhere]">
				{partner.organization}
				<div className="font-normal text-muted-foreground">{partner.app}</div>
			</div>
		),
	},
	{
		accessorKey: "email",
		header: "Contact email",
		cell: ({ row }) => (
			<div className="min-w-40 max-w-xs whitespace-normal [overflow-wrap:anywhere]">
				{row.original.email}
			</div>
		),
	},
	{
		id: "monthly requests",
		accessorKey: "monthlyVolume",
		header: "Monthly requests",
		cell: ({ row }) => (
			<span className="tabular-nums">{row.original.monthlyVolume}</span>
		),
	},
	{
		accessorKey: "status",
		header: "Status",
		cell: ({ row }) => (
			<Badge
				className="capitalize"
				variant={statusVariants[row.original.status]}
			>
				{row.original.status}
			</Badge>
		),
	},
	{
		id: "actions",
		header: "Actions",
		enableHiding: false,
		cell: ({ row: { original: partner } }) => {
			const label =
				partner.status === "pending"
					? "Review"
					: partner.status === "approved"
						? "Manage"
						: "View";
			return (
				<Dialog>
					<DialogTrigger asChild>
						<Button
							variant="outline"
							size="sm"
							aria-label={
								label + " " + partner.organization + " · " + partner.app
							}
						>
							{label}
						</Button>
					</DialogTrigger>
					<DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl grid-cols-1 overflow-y-auto whitespace-normal rounded-xl p-4 [overflow-wrap:anywhere] sm:p-6">
						<DialogHeader className="pr-6 text-left">
							<DialogTitle>
								{partner.organization} · {partner.app}
							</DialogTitle>
							<DialogDescription className="capitalize">
								{partner.status}
							</DialogDescription>
						</DialogHeader>
						{partner.details}
					</DialogContent>
				</Dialog>
			);
		},
	},
];

export function PartnersTable({ data }: { data: Application[] }) {
	return (
		<ReusableDataTable
			columns={columns}
			data={data}
			getRowId={(row) => row.id}
			pageSize={25}
			enablePagination={false}
			leftToolbarContent={<h2 className="text-sm font-medium">Applications</h2>}
		/>
	);
}
