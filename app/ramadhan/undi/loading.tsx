import { UserLayout } from "@/components/layout/user-layout";
import { Skeleton } from "@/components/ui/skeleton";
export default function Loading() {
	return (
		<UserLayout title="30 Masjid, Pilihan Anda">
			<output className="sr-only">Memuatkan undian…</output>
			<Skeleton className="h-96 rounded-2xl lg:h-80" />
			<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-8">
				<Skeleton className="h-40 rounded-xl lg:order-last" />
				<Skeleton className="h-96 rounded-xl" />
			</div>
		</UserLayout>
	);
}
