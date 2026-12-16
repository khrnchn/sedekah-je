"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { CheckCircle, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ReviewNote } from "../_components/review-note";
import {
	InstitutionCategoryBadge,
	RecordIdCell,
	ReviewDateCell,
} from "../_components/review-table-cells";

export type ClaimRequestRow = {
	id: number;
	institutionId: number;
	institutionName: string;
	institutionCategory: string;
	userId: string;
	userName: string | null;
	userEmail: string;
	sourceUrl: string | null;
	description: string | null;
	status: "pending" | "approved" | "rejected";
	adminNotes: string | null;
	reviewedBy: string | null;
	reviewedAt: Date | null;
	reviewerName: string | null;
	createdAt: Date;
};

type OpenDialogFn = (
	claim: ClaimRequestRow,
	type: "approve" | "reject",
) => void;

function StatusBadge({ status }: { status: ClaimRequestRow["status"] }) {
	if (status === "pending") {
		return (
			<Badge variant="outline" className="border-yellow-500 text-yellow-600">
				Pending
			</Badge>
		);
	}
	if (status === "approved") {
		return (
			<Badge className="bg-green-600 hover:bg-green-700">Diluluskan</Badge>
		);
	}
	return <Badge variant="destructive">Ditolak</Badge>;
}

export function createColumns(
	openDialog: OpenDialogFn,
): ColumnDef<ClaimRequestRow>[] {
	return [
		{
			accessorKey: "id",
			header: "ID",
			cell: ({ row }) => <RecordIdCell id={row.original.id} />,
			enableSorting: false,
		},
		{
			accessorKey: "institutionName",
			header: "Institusi",
			cell: ({ row }) => (
				<div className="min-w-40 max-w-64">
					<div className="font-medium [overflow-wrap:anywhere]">
						{row.original.institutionName}
					</div>
					{row.original.status !== "pending" && (
						<ReviewNote
							name={row.original.institutionName}
							notes={row.original.adminNotes}
							title="Catatan semakan"
						/>
					)}
				</div>
			),
			enableSorting: false,
		},
		{
			accessorKey: "institutionCategory",
			header: "Kategori",
			cell: ({ row }) => (
				<InstitutionCategoryBadge category={row.original.institutionCategory} />
			),
			enableSorting: false,
		},
		{
			id: "userName",
			header: "Pemohon",
			cell: ({ row }) => {
				const name = row.original.userName;
				const email = row.original.userEmail;
				return <div>{name || email || "-"}</div>;
			},
			enableSorting: false,
		},
		{
			accessorKey: "status",
			header: "Status",
			cell: ({ row }) => <StatusBadge status={row.getValue("status")} />,
			enableSorting: false,
		},
		{
			accessorKey: "createdAt",
			header: "Tarikh Mohon",
			cell: ({ row }) => <ReviewDateCell date={row.original.createdAt} />,
			enableSorting: false,
		},
		{
			id: "reviewerName",
			header: "Disemak Oleh",
			cell: ({ row }) => {
				const reviewerName = row.original.reviewerName;
				return <div>{reviewerName ?? "-"}</div>;
			},
			enableSorting: false,
		},
		{
			accessorKey: "reviewedAt",
			header: "Tarikh Semakan",
			cell: ({ row }) => <ReviewDateCell date={row.original.reviewedAt} />,
			enableSorting: false,
		},
		{
			id: "actions",
			header: "",
			cell: ({ row }) => {
				const claim = row.original;
				const isPending = claim.status === "pending";

				if (isPending) {
					return (
						<div className="flex items-center gap-2">
							<Button
								size="sm"
								variant="outline"
								className="text-green-600 hover:text-green-700 dark:text-emerald-300 dark:hover:text-emerald-200"
								onClick={() => openDialog(claim, "approve")}
							>
								<CheckCircle className="mr-1 h-4 w-4" />
								Luluskan
							</Button>
							<Button
								size="sm"
								variant="outline"
								className="text-red-600 hover:text-red-700 dark:text-destructive dark:hover:text-destructive"
								onClick={() => openDialog(claim, "reject")}
							>
								<XCircle className="mr-1 h-4 w-4" />
								Tolak
							</Button>
						</div>
					);
				}

				return null;
			},
			enableSorting: false,
		},
	];
}
