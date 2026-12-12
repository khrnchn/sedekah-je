import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function StatsSkeleton() {
	return (
		<div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
			{Array.from({ length: 4 }).map((_, i) => (
				<Card key={i}>
					<CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0 p-4 pb-2">
						<Skeleton className="h-4 w-24" />
						<Skeleton className="size-4 shrink-0" />
					</CardHeader>
					<CardContent className="p-4 pt-0">
						<Skeleton className="h-8 w-16" />
					</CardContent>
				</Card>
			))}
		</div>
	);
}

export function ChartSkeleton() {
	return (
		<div className="grid grid-cols-1 gap-4 md:gap-6" aria-busy="true">
			<Card>
				<CardHeader>
					<Skeleton className="h-6 w-40" />
					<Skeleton className="h-4 w-64 max-w-full" />
				</CardHeader>
				<CardContent>
					<Skeleton className="mb-4 h-4 w-44" />
					<Skeleton className="h-56 w-full sm:h-64" />
				</CardContent>
			</Card>
			<div className="grid grid-cols-1 gap-4 md:gap-6 lg:grid-cols-2">
				{[5, 10].map((rows) => (
					<Card key={rows}>
						<CardHeader>
							<Skeleton className="h-6 w-36" />
							<Skeleton className="h-4 w-40" />
						</CardHeader>
						<CardContent className="space-y-2.5">
							{Array.from({ length: rows }, (_, i) => (
								<Skeleton key={i} className="h-5 w-full" />
							))}
						</CardContent>
					</Card>
				))}
			</div>
		</div>
	);
}

export function MapSkeleton() {
	return (
		<Card>
			<CardHeader>
				<Skeleton className="h-6 w-48" />
			</CardHeader>
			<CardContent>
				<div className="space-y-4">
					<div className="grid grid-cols-3 gap-4">
						{Array.from({ length: 3 }).map((_, i) => (
							<div key={i} className="text-center">
								<Skeleton className="mx-auto mb-2 h-8 w-12" />
								<Skeleton className="mx-auto h-3 w-20" />
							</div>
						))}
					</div>
					<div className="space-y-2">
						<Skeleton className="h-4 w-24" />
						{Array.from({ length: 5 }).map((_, i) => (
							<div
								key={i}
								className="flex items-center justify-between rounded bg-muted/50 p-2"
							>
								<div className="flex items-center gap-2">
									<Skeleton className="h-4 w-8" />
									<Skeleton className="h-4 w-24" />
								</div>
								<Skeleton className="h-4 w-8" />
							</div>
						))}
					</div>
				</div>
			</CardContent>
		</Card>
	);
}

export function TableSkeleton() {
	return (
		<Card>
			<CardHeader>
				<div className="flex items-center justify-between">
					<Skeleton className="h-6 w-48" />
					<Skeleton className="h-8 w-20" />
				</div>
			</CardHeader>
			<CardContent>
				<div className="space-y-4">
					<div className="grid grid-cols-6 gap-4 border-b pb-2">
						{Array.from({ length: 6 }).map((_, i) => (
							<Skeleton key={i} className="h-4 w-full" />
						))}
					</div>
					{Array.from({ length: 5 }).map((_, i) => (
						<div key={i} className="grid grid-cols-6 gap-4 py-2">
							{Array.from({ length: 6 }).map((_, j) => (
								<Skeleton key={j} className="h-4 w-full" />
							))}
						</div>
					))}
				</div>
			</CardContent>
		</Card>
	);
}
