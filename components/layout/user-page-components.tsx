import type { LucideIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

// Shared stat card component
interface StatCardProps {
	icon?: LucideIcon;
	value: number | string;
	label: string;
	className?: string;
}

export function StatCard({
	icon: Icon,
	value,
	label,
	className,
}: StatCardProps) {
	return (
		<div className={cn("flex flex-col gap-1 bg-card p-4 sm:p-5", className)}>
			<p className="flex items-center gap-1.5 text-xs text-muted-foreground sm:text-sm">
				{Icon && <Icon className="size-4 text-primary" aria-hidden />}
				{label}
			</p>
			<p className="text-2xl font-extrabold tabular-nums tracking-[-0.02em] text-foreground sm:text-3xl">
				{value}
			</p>
		</div>
	);
}

export function StatCardSkeleton() {
	return (
		<div className="flex flex-col gap-2 bg-card p-4 sm:p-5">
			<Skeleton className="h-4 w-24" />
			<Skeleton className="h-8 w-16" />
		</div>
	);
}

// One bordered strip; cells are separated by the 1px gap showing the border colour.
interface StatsGridProps {
	children?: React.ReactNode;
	cols?: 2 | 3 | 4;
	loading?: boolean;
}

export function StatsGrid({
	children,
	cols = 3,
	loading = false,
}: StatsGridProps) {
	const gridClass = {
		2: "grid-cols-2",
		3: "grid-cols-2 md:grid-cols-3",
		4: "grid-cols-2 md:grid-cols-4",
	}[cols];

	return (
		<div
			className={cn(
				"grid gap-px overflow-hidden rounded-xl border border-border bg-border",
				gridClass,
			)}
		>
			{loading
				? Array.from({ length: cols }, (_, i) => <StatCardSkeleton key={i} />)
				: children}
		</div>
	);
}

// Empty state component
interface EmptyStateProps {
	title: string;
	description: string;
	icon?: LucideIcon;
}

export function EmptyState({
	title,
	description,
	icon: Icon,
}: EmptyStateProps) {
	return (
		<div className="text-center py-12">
			{Icon && (
				<Icon className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
			)}
			<h3 className="text-lg font-semibold">{title}</h3>
			<p className="text-muted-foreground mt-2 max-w-md mx-auto">
				{description}
			</p>
		</div>
	);
}

// Loading skeleton for list items
export function ListItemSkeleton({ count = 3 }: { count?: number }) {
	return (
		<div className="space-y-4">
			{Array.from({ length: count }, (_, i) => (
				<div
					key={i}
					className="flex items-center gap-2 md:gap-4 p-2 md:p-3 rounded-lg"
				>
					<Skeleton className="w-8 h-8 rounded-full" />
					<div className="flex-1 space-y-2">
						<Skeleton className="h-4 w-3/4" />
						<Skeleton className="h-3 w-1/2" />
					</div>
					<div className="flex gap-2">
						<Skeleton className="h-6 w-16" />
						<Skeleton className="h-6 w-20" />
					</div>
				</div>
			))}
		</div>
	);
}
