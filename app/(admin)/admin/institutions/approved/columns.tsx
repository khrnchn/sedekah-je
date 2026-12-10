"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { Checkbox } from "@/components/ui/checkbox";
import { createInstitutionColumns } from "../_components/institution-columns";
import { ApprovalEmailStatus } from "./approval-email-status";
import type { ApprovedInstitution } from "./approved-table";
import { AssignContributorDialog } from "./assign-contributor-dialog";
import { UndoApprovalDialog } from "./undo-approval-dialog";

type User = {
	id: string;
	name: string | null;
	email: string;
	username: string | null;
};

const { details, reviewDate } =
	createInstitutionColumns<ApprovedInstitution>("approved");

export const createColumns = (
	users: User[],
): ColumnDef<ApprovedInstitution>[] => {
	return [
		{
			id: "select",
			header: ({ table }) => (
				<Checkbox
					checked={
						table.getIsAllPageRowsSelected() ||
						(table.getIsSomePageRowsSelected() && "indeterminate")
					}
					onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
					aria-label="Select all"
				/>
			),
			cell: ({ row }) => (
				<Checkbox
					checked={row.getIsSelected()}
					onCheckedChange={(value) => row.toggleSelected(!!value)}
					aria-label="Select row"
				/>
			),
			enableSorting: false,
			enableHiding: false,
		},
		...details,
		{
			accessorKey: "reviewedBy",
			header: "Approved By",
			cell: ({ row }) => {
				const reviewerName = row.original.reviewerName;
				const reviewerId = row.getValue("reviewedBy") as string | null;
				return <div>{reviewerName ?? reviewerId ?? "-"}</div>;
			},
			enableSorting: false,
		},
		reviewDate,
		{
			id: "approvalEmail",
			header: "Approval email",
			cell: ({ row }) => (
				<ApprovalEmailStatus
					institutionId={row.original.id}
					email={row.original.approvalEmail}
				/>
			),
			enableSorting: false,
		},
		{
			id: "actions",
			cell: ({ row }) => {
				return (
					<div className="flex items-center gap-2">
						<AssignContributorDialog
							institutionId={row.original.id}
							institutionName={row.original.name}
							currentContributorId={row.original.contributorId}
							currentContributorName={row.original.contributorName}
							users={users}
						/>
						<UndoApprovalDialog
							institutionId={row.original.id}
							institutionName={row.original.name}
						/>
					</div>
				);
			},
			enableSorting: false,
		},
	];
};
