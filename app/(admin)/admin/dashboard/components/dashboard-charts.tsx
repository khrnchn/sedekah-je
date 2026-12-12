import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { getInstitutionCategoryLabel } from "@/lib/institution-categories";
import { MonthlyChart } from "./charts/monthly-chart";

interface DashboardChartsProps {
	categoryData: { category: string; count: number }[];
	stateData: { state: string; count: number }[];
	monthlyData: React.ComponentProps<typeof MonthlyChart>["data"];
}

interface DistributionRow {
	label: string;
	count: number;
}

function DistributionChart({ data }: { data: DistributionRow[] }) {
	if (!data.length) {
		return (
			<p className="text-sm text-muted-foreground">
				No approved institutions yet.
			</p>
		);
	}

	const max = Math.max(...data.map(({ count }) => count), 1);

	return (
		<ul className="space-y-2.5">
			{data.map(({ label, count }) => (
				<li
					key={label}
					className="grid grid-cols-[minmax(0,1fr)_minmax(2rem,1fr)_auto] items-center gap-3 text-sm"
				>
					<span className="min-w-0 break-words">{label}</span>
					<div aria-hidden="true" className="h-2 rounded-full bg-muted">
						<div
							className="h-full rounded-full bg-primary"
							style={{ width: `${(count / max) * 100}%` }}
						/>
					</div>
					<span className="min-w-[4ch] text-right font-medium tabular-nums">
						{count.toLocaleString("en-MY")}
					</span>
				</li>
			))}
		</ul>
	);
}

export function DashboardCharts({
	categoryData,
	stateData,
	monthlyData,
}: DashboardChartsProps) {
	const categoryCounts = new Map<string, number>();
	for (const { category, count } of categoryData) {
		const label = getInstitutionCategoryLabel(category);
		categoryCounts.set(label, (categoryCounts.get(label) ?? 0) + count);
	}

	const categories = Array.from(categoryCounts, ([label, count]) => ({
		label,
		count,
	})).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
	const states = stateData
		.map(({ state, count }) => ({ label: state, count }))
		.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
		.slice(0, 10);

	return (
		<section
			aria-label="Institution analytics"
			className="grid grid-cols-1 gap-4 md:gap-6"
		>
			<Card className="min-w-0">
				<CardHeader>
					<CardTitle className="text-lg">Monthly submissions</CardTitle>
					<CardDescription>
						Institutions grouped by submission month and current review status.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<MonthlyChart data={monthlyData} />
				</CardContent>
			</Card>
			<div className="grid grid-cols-1 gap-4 md:gap-6 lg:grid-cols-2">
				<Card className="min-w-0">
					<CardHeader>
						<CardTitle className="text-lg">By category</CardTitle>
						<CardDescription>Approved institutions</CardDescription>
					</CardHeader>
					<CardContent>
						<DistributionChart data={categories} />
					</CardContent>
				</Card>
				<Card className="min-w-0">
					<CardHeader>
						<CardTitle className="text-lg">
							Top states and territories
						</CardTitle>
						<CardDescription>
							Up to 10 by approved institution count
						</CardDescription>
					</CardHeader>
					<CardContent>
						<DistributionChart data={states} />
					</CardContent>
				</Card>
			</div>
		</section>
	);
}
