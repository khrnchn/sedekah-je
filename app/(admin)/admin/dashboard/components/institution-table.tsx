import Link from "next/link";
import { TableEmptyState } from "@/components/table-empty-state";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { formatDateTime } from "@/lib/date-utils";
import { getInstitutionCategoryLabel } from "@/lib/institution-categories";

interface InstitutionTableProps {
	data: Array<{
		id: number;
		name: string;
		status: "pending" | "approved" | "rejected";
		category: string;
		state: string;
		city: string;
		contributorName: string | null;
		createdAt: Date;
		reviewedAt: Date | null;
	}>;
}

export function InstitutionTable({
	data: institutions,
}: InstitutionTableProps) {
	const getStatusColor = (status: string) => {
		switch (status) {
			case "pending":
				return "warning";
			case "approved":
				return "success";
			case "rejected":
				return "destructive";
			default:
				return "default";
		}
	};

	/* oxlint-disable jsx-a11y/no-noninteractive-tabindex -- Keyboard users need focus to scroll the table. */
	return (
		<Card>
			<CardHeader>
				<CardTitle className="text-lg">Recent institutions</CardTitle>
			</CardHeader>
			<CardContent>
				{institutions.length === 0 ? (
					<TableEmptyState title="No institutions found" />
				) : (
					<section
						aria-label="Recent institutions table"
						tabIndex={0}
						className="overflow-x-auto rounded-lg border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&>div]:overflow-visible"
					>
						<Table className="min-w-[42rem]">
							<TableHeader>
								<TableRow>
									<TableHead className="min-w-36">Institution</TableHead>
									<TableHead>Status</TableHead>
									<TableHead>Category</TableHead>
									<TableHead>Location</TableHead>
									<TableHead>Contributor</TableHead>
									<TableHead>Created</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{institutions.map((institution) => (
									<TableRow key={institution.id}>
										<TableCell>
											<div>
												<Link
													href={`/admin/institutions/${institution.status}/${institution.id}`}
													className="rounded-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
												>
													{institution.name}
												</Link>
												<div className="text-xs text-muted-foreground">
													ID: {institution.id}
												</div>
											</div>
										</TableCell>
										<TableCell>
											<Badge
												variant={getStatusColor(institution.status)}
												className="text-xs"
											>
												{institution.status}
											</Badge>
										</TableCell>
										<TableCell>
											<Badge variant="outline" className="text-xs">
												{getInstitutionCategoryLabel(institution.category)}
											</Badge>
										</TableCell>
										<TableCell>
											<div className="text-sm">
												<div>{institution.city}</div>
												<div className="text-xs text-muted-foreground">
													{institution.state}
												</div>
											</div>
										</TableCell>

										<TableCell>
											<div className="flex items-center gap-2">
												<span className="text-sm">
													{institution.contributorName || "Anonymous"}
												</span>
											</div>
										</TableCell>
										<TableCell>
											<span className="text-sm">
												{formatDateTime(institution.createdAt)}
											</span>
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
					</section>
				)}
			</CardContent>
		</Card>
	);
}
