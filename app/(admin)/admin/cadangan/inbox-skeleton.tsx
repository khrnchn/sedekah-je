import { Skeleton } from "@/components/ui/skeleton";
export function InboxSkeleton() {
	return (
		<div className="divide-y rounded-lg border" aria-busy="true">
			<span className="sr-only">Loading suggestions…</span>
			{[1, 2, 3].map((id) => (
				<div key={id} className="space-y-3 p-4">
					<Skeleton className="h-5 w-48 max-w-full" />
					<Skeleton className="h-6 w-3/4" />
					<Skeleton className="h-9 w-36" />
				</div>
			))}
		</div>
	);
}
