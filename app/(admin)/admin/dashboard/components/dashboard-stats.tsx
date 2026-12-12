import { Building2, CheckCircle, Clock, XCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface DashboardStatsProps {
	data: {
		total: number;
		pending: number;
		approved: number;
		rejected: number;
	};
}

export function DashboardStats({ data: stats }: DashboardStatsProps) {
	const statCards = [
		{ title: "Total institutions", value: stats.total, icon: Building2 },
		{ title: "Pending review", value: stats.pending, icon: Clock },
		{ title: "Approved", value: stats.approved, icon: CheckCircle },
		{ title: "Rejected", value: stats.rejected, icon: XCircle },
	];

	return (
		<div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
			{statCards.map((stat) => (
				<Card key={stat.title} className="min-w-0">
					<CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0 p-4 pb-2">
						<CardTitle className="text-sm font-medium leading-snug text-muted-foreground">
							{stat.title}
						</CardTitle>
						<stat.icon
							aria-hidden="true"
							className="size-4 shrink-0 text-muted-foreground"
						/>
					</CardHeader>
					<CardContent className="p-4 pt-0 text-2xl font-semibold tabular-nums">
						{stat.value.toLocaleString("en-MY")}
					</CardContent>
				</Card>
			))}
		</div>
	);
}
