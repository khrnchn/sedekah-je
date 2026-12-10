import type { Column, ColumnDef } from "@tanstack/react-table";
import { ArrowUpDownIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
	InstitutionCategoryBadge,
	RecordIdCell,
	ReviewDateCell,
} from "../../_components/review-table-cells";

type InstitutionRow = {
	id: number;
	name: string;
	category: string;
	state: string;
	city: string;
	contributorName: string | null;
	contributorId: string | null;
	reviewedAt: Date | null;
};

function sortableHeader<T>(label: string) {
	return ({ column }: { column: Column<T> }) => (
		<Button
			variant="ghost"
			onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
		>
			{label}
			<ArrowUpDownIcon className="ml-2 h-4 w-4" aria-hidden="true" />
		</Button>
	);
}

export function createInstitutionColumns<T extends InstitutionRow>(
	status: "approved" | "rejected",
	renderNameDetail?: (institution: T) => ReactNode,
): { details: ColumnDef<T>[]; reviewDate: ColumnDef<T> } {
	const canSort = status === "rejected";

	return {
		details: [
			{
				accessorKey: "id",
				header: "ID",
				cell: ({ row }) => <RecordIdCell id={row.original.id} />,
				enableSorting: canSort,
			},
			{
				accessorKey: "name",
				header: canSort ? sortableHeader<T>("Name") : "Name",
				cell: ({ row }) => {
					const { id, name } = row.original;
					return (
						<div className="min-w-40 max-w-64">
							<Link
								href={`/admin/institutions/${status}/${id}`}
								className="font-medium [overflow-wrap:anywhere] hover:underline"
							>
								{name}
							</Link>
							{renderNameDetail?.(row.original)}
						</div>
					);
				},
				enableSorting: canSort,
			},
			{
				accessorKey: "category",
				header: "Category",
				cell: ({ row }) => (
					<InstitutionCategoryBadge category={row.original.category} />
				),
				filterFn: (row, id, value) => value.includes(row.getValue(id)),
				enableSorting: canSort,
			},
			{
				accessorKey: "state",
				header: canSort ? sortableHeader<T>("State") : "State",
				cell: ({ row }) => <div>{row.original.state}</div>,
				enableSorting: canSort,
			},
			{
				accessorKey: "city",
				header: "City",
				cell: ({ row }) => <div>{row.original.city}</div>,
				enableSorting: canSort,
			},
			{
				accessorKey: "contributorName",
				header: "Contributor",
				cell: ({ row }) => (
					<div>
						{row.original.contributorName ?? row.original.contributorId ?? "-"}
					</div>
				),
				enableSorting: canSort,
			},
		],
		reviewDate: {
			accessorKey: "reviewedAt",
			header: canSort ? sortableHeader<T>("Date Rejected") : "Date Approved",
			cell: ({ row }) => <ReviewDateCell date={row.original.reviewedAt} />,
			enableSorting: canSort,
		},
	};
}
