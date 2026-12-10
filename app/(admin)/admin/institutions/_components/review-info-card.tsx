import { ClipboardCheck } from "lucide-react";
import type { ReactNode } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatFullDate, formatTime } from "@/lib/date-utils";
import { cn } from "@/lib/utils";

type Props = {
	status: "approved" | "rejected";
	reviewerName: string | null;
	reviewedAt: Date | null;
	adminNotes: string | null;
	children?: ReactNode;
};

export default function ReviewInfoCard({
	status,
	reviewerName,
	reviewedAt,
	adminNotes,
	children,
}: Props) {
	const verb = status === "approved" ? "Approved" : "Rejected";
	return (
		<Card>
			<CardHeader className="p-5 pb-4">
				<CardTitle className="flex items-center gap-2 text-base font-semibold">
					<ClipboardCheck className="h-4 w-4 text-muted-foreground" />
					Review
				</CardTitle>
			</CardHeader>
			<CardContent className="space-y-4 p-5 pt-0">
				<dl className="grid gap-4 sm:grid-cols-3">
					<div className="space-y-1.5">
						<dt className="text-sm font-medium">Status</dt>
						<dd
							className={cn(
								"rounded-md border bg-muted/40 p-3 text-sm font-medium",
								status === "approved"
									? "text-green-600 dark:text-green-400"
									: "text-destructive",
							)}
						>
							{verb}
						</dd>
					</div>
					<div className="space-y-1.5">
						<dt className="text-sm font-medium">{verb} by</dt>
						<dd className="truncate rounded-md border bg-muted/40 p-3 text-sm font-medium">
							{reviewerName ?? "-"}
						</dd>
					</div>
					<div className="space-y-1.5">
						<dt className="text-sm font-medium">{verb} at</dt>
						<dd className="rounded-md border bg-muted/40 p-3">
							<div className="text-sm font-medium">
								{reviewedAt ? formatFullDate(reviewedAt) : "N/A"}
							</div>
							{reviewedAt && (
								<div className="text-xs text-muted-foreground">
									{formatTime(reviewedAt)}
								</div>
							)}
						</dd>
					</div>
				</dl>
				<div className="space-y-1.5">
					<div className="text-sm font-medium">Admin notes</div>
					{adminNotes?.trim() ? (
						<p className="whitespace-pre-wrap rounded-md border bg-muted/40 p-3 text-sm leading-relaxed [overflow-wrap:anywhere]">
							{adminNotes}
						</p>
					) : (
						<p className="rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">
							No admin notes
						</p>
					)}
				</div>
				{children}
			</CardContent>
		</Card>
	);
}
