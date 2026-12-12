import {
	ChartSkeleton,
	StatsSkeleton,
	TableSkeleton,
} from "./components/loading-skeletons";

export default function DashboardLoading() {
	return (
		<div className="grid grid-cols-1 gap-4 md:gap-6" aria-busy="true">
			<StatsSkeleton />
			<ChartSkeleton />
			<TableSkeleton />
		</div>
	);
}
