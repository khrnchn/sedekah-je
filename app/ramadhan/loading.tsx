import { Header } from "@/components/shared/header";
import { Skeleton } from "@/components/ui/skeleton";

export default function RamadhanLoading() {
	return (
		<>
			<Header />
			<main className="container mx-auto max-w-4xl px-4 py-8">
				<div className="mb-8">
					<Skeleton className="mb-2 h-9 w-full max-w-80" />
					<Skeleton className="h-5 w-full max-w-96" />
				</div>
				<Skeleton className="mb-10 h-48 w-full rounded-lg" />
				<div className="mb-4">
					<Skeleton className="h-7 w-48" />
				</div>
				<div className="grid grid-cols-3 gap-3 sm:grid-cols-5 sm:gap-4">
					{Array.from({ length: 30 }).map((_, i) => (
						<Skeleton key={i} className="h-28 rounded-lg" />
					))}
				</div>
			</main>
		</>
	);
}
