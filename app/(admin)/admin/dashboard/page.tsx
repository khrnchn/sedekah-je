import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import {
	AsyncDashboardCharts,
	AsyncDashboardMap,
	AsyncDashboardStats,
	AsyncInstitutionTable,
	AsyncTopContributors,
} from "./components/async-components";
import {
	ChartSkeleton,
	MapSkeleton,
	StatsSkeleton,
	TableSkeleton,
} from "./components/loading-skeletons";

export default function DashboardPage() {
	return (
		<div className="grid grid-cols-1 gap-4 md:gap-6">
			<Suspense fallback={<StatsSkeleton />}>
				<AsyncDashboardStats />
			</Suspense>
			<Suspense fallback={<ChartSkeleton />}>
				<AsyncDashboardCharts />
			</Suspense>
			<Suspense fallback={<TableSkeleton />}>
				<AsyncInstitutionTable />
			</Suspense>
			<div className="grid grid-cols-1 items-start gap-4 md:gap-6 xl:grid-cols-2">
				<Suspense fallback={<MapSkeleton />}>
					<AsyncDashboardMap />
				</Suspense>
				<Suspense fallback={<Skeleton className="h-56 rounded-xl" />}>
					<AsyncTopContributors />
				</Suspense>
			</div>
		</div>
	);
}
