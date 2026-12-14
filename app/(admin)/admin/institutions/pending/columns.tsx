"use client";

import type { ColumnDef } from "@tanstack/react-table";
import {
	ArrowUpDownIcon,
	CheckIcon,
	CopyIcon,
	ImageOffIcon,
	MapPinOffIcon,
	MoreHorizontalIcon,
	QrCodeIcon,
	ScanLineIcon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDateTime } from "@/lib/date-utils";
import type { ReviewBlockerCode } from "@/lib/features/institution-review/review-blockers";
import {
	getPendingReviewHref,
	INCLUDE_AUTOMATED_QUERY,
	shouldIncludeAutomated,
} from "../_lib/pending-review-scope";
import type { PendingInstitutionRow } from "./pending-row";

const BLOCKER_LABELS: Record<
	Exclude<ReviewBlockerCode, "duplicate">,
	{ label: string; icon: typeof QrCodeIcon }
> = {
	"qr-image": { label: "No QR", icon: ImageOffIcon },
	"qr-content": { label: "No content", icon: ScanLineIcon },
	address: { label: "No address", icon: MapPinOffIcon },
	coords: { label: "No coords", icon: MapPinOffIcon },
};

function PendingInstitutionLink({
	id,
	children,
	className,
}: {
	id: number;
	children: ReactNode;
	className?: string;
}) {
	const searchParams = useSearchParams();
	const includeAutomated = shouldIncludeAutomated(
		searchParams.get(INCLUDE_AUTOMATED_QUERY) ?? undefined,
	);

	return (
		<Link
			href={getPendingReviewHref(id, includeAutomated)}
			className={className}
		>
			{children}
		</Link>
	);
}

export const columns: ColumnDef<PendingInstitutionRow>[] = [
	{
		id: "select",
		header: ({ table }) => (
			<Checkbox
				checked={table.getIsAllPageRowsSelected()}
				onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
				aria-label="Select all"
				className="translate-y-[2px]"
			/>
		),
		cell: ({ row }) => (
			<Checkbox
				checked={row.getIsSelected()}
				onCheckedChange={(value) => row.toggleSelected(!!value)}
				aria-label="Select row"
				className="translate-y-[2px]"
			/>
		),
		enableSorting: false,
		enableHiding: false,
	},
	{
		accessorKey: "id",
		header: "ID",
		cell: ({ row }) => (
			<div className="font-mono text-sm">{row.getValue("id")}</div>
		),
	},
	{
		id: "qr",
		header: "QR",
		enableSorting: false,
		cell: ({ row }) => {
			const { id, qrImage, name } = row.original;
			if (!qrImage) {
				return (
					<div className="flex h-10 w-10 items-center justify-center rounded border bg-muted text-muted-foreground">
						<QrCodeIcon className="h-4 w-4" />
						<span className="sr-only">No QR image</span>
					</div>
				);
			}
			return (
				<PendingInstitutionLink id={id} className="block h-10 w-10">
					{/* The R2 host is in next.config remotePatterns, so the optimizer
					    shrinks these full-size QR photos down to the thumbnail. */}
					<Image
						src={qrImage}
						alt={`QR for ${name}`}
						width={40}
						height={40}
						className="h-10 w-10 rounded border object-cover"
					/>
				</PendingInstitutionLink>
			);
		},
	},
	{
		accessorKey: "name",
		header: ({ column }) => {
			return (
				<Button
					variant="ghost"
					onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
				>
					Name
					<ArrowUpDownIcon className="ml-2 h-4 w-4" />
				</Button>
			);
		},
		cell: ({ row }) => (
			<PendingInstitutionLink
				id={row.getValue("id")}
				className="font-medium hover:underline"
			>
				{row.getValue("name")}
			</PendingInstitutionLink>
		),
	},
	{
		id: "readiness",
		header: "Readiness",
		enableSorting: false,
		cell: ({ row }) => {
			const { blockers, duplicateOf } = row.original;
			if (blockers.length === 0) {
				return (
					<Badge className="gap-1 bg-green-600 pl-2 pr-2.5 hover:bg-green-700">
						<CheckIcon className="h-3 w-3" aria-hidden />
						Ready
					</Badge>
				);
			}
			return (
				<div className="flex flex-wrap gap-1">
					{blockers.map((blocker) => {
						if (blocker.code === "duplicate") {
							return (
								<Link
									key={blocker.code}
									href={
										duplicateOf?.status === "pending"
											? getPendingReviewHref(duplicateOf.id, false)
											: `/admin/institutions/approved/${blocker.duplicateInstitutionId}`
									}
									className="hover:underline"
								>
									<Badge variant="destructive" className="gap-1 pl-2 pr-2.5">
										<CopyIcon className="h-3 w-3" aria-hidden />
										Dup #{blocker.duplicateInstitutionId}
									</Badge>
								</Link>
							);
						}
						const { label, icon: Icon } = BLOCKER_LABELS[blocker.code];
						return (
							<Badge
								key={blocker.code}
								variant="outline"
								className="gap-1 border-amber-500/60 bg-amber-50 pl-2 pr-2.5 text-amber-700 dark:border-amber-500/40 dark:bg-amber-950/30 dark:text-amber-400"
							>
								<Icon className="h-3 w-3" aria-hidden />
								{label}
							</Badge>
						);
					})}
				</div>
			);
		},
	},
	{
		accessorKey: "category",
		header: "Category",
		cell: ({ row }) => {
			const category = row.getValue("category") as string;
			return (
				<Badge variant="secondary" className="capitalize">
					{category}
				</Badge>
			);
		},
		filterFn: (row, id, value) => {
			return value.includes(row.getValue(id));
		},
	},
	{
		accessorKey: "state",
		header: ({ column }) => {
			return (
				<Button
					variant="ghost"
					onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
				>
					State
					<ArrowUpDownIcon className="ml-2 h-4 w-4" />
				</Button>
			);
		},
		cell: ({ row }) => <div>{row.getValue("state")}</div>,
	},
	{
		accessorKey: "city",
		header: "City",
		cell: ({ row }) => <div>{row.getValue("city")}</div>,
	},
	{
		accessorKey: "contributorName",
		header: "Contributor",
		cell: ({ row }) => {
			const name = row.getValue("contributorName") as string | null;
			const id = row.original.contributorId;
			return <div>{name ?? id ?? "-"}</div>;
		},
	},
	{
		accessorKey: "createdAt",
		header: ({ column }) => {
			return (
				<Button
					variant="ghost"
					onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
				>
					Date
					<ArrowUpDownIcon className="ml-2 h-4 w-4" />
				</Button>
			);
		},
		cell: ({ row }) => {
			const date = row.getValue("createdAt") as Date | null;
			return <div>{formatDateTime(date)}</div>;
		},
	},
	{
		id: "actions",
		enableHiding: false,
		cell: ({ row }) => {
			const institution = row.original;

			return (
				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<Button variant="ghost" className="h-8 w-8 p-0">
							<span className="sr-only">Open menu</span>
							<MoreHorizontalIcon className="h-4 w-4" />
						</Button>
					</DropdownMenuTrigger>
					<DropdownMenuContent align="end">
						<DropdownMenuLabel>Actions</DropdownMenuLabel>
						<DropdownMenuItem
							onClick={() => {
								void navigator.clipboard.writeText(institution.id.toString());
								toast.success("Institution ID copied to clipboard", {
									description: "You can now paste it to the admin",
								});
							}}
						>
							Copy institution ID
						</DropdownMenuItem>
						<DropdownMenuSeparator />
						<DropdownMenuItem asChild>
							<PendingInstitutionLink id={institution.id}>
								View details
							</PendingInstitutionLink>
						</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
			);
		},
	},
];
