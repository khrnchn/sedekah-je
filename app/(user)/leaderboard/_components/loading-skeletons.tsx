import { StatsGrid } from "@/components/layout/user-page-components";
import { Skeleton } from "@/components/ui/skeleton";

export function TopContributorsSkeleton() {
	return (
		<div className="flex flex-col gap-4">
			<Skeleton className="h-6 w-48" />
			<div className="grid gap-3 sm:grid-cols-3">
				{Array.from({ length: 3 }, (_, i) => (
					<Skeleton key={i} className="h-[76px] rounded-xl" />
				))}
			</div>
			<Skeleton className="h-96 rounded-xl" />
		</div>
	);
}

export function LeaderboardLoadingFallback() {
	return (
		<div className="space-y-8">
			<StatsGrid cols={4} loading={true} />
			<TopContributorsSkeleton />
		</div>
	);
}
