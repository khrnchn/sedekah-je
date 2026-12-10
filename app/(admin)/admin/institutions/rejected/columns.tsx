"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { ReviewNote } from "../../_components/review-note";
import { createInstitutionColumns } from "../_components/institution-columns";
import type { RejectedInstitution } from "./rejected-table";
import { UndoRejectionDialog } from "./undo-rejection-dialog";

const { details, reviewDate } = createInstitutionColumns<RejectedInstitution>(
	"rejected",
	({ name, adminNotes }) => (
		<ReviewNote name={name} notes={adminNotes} title="Catatan penolakan" />
	),
);

export const columns: ColumnDef<RejectedInstitution>[] = [
	...details,
	reviewDate,
	{
		id: "actions",
		cell: ({ row }) => (
			<UndoRejectionDialog
				institutionId={row.original.id}
				institutionName={row.original.name}
			/>
		),
	},
];
