import { Header } from "@/components/shared/header";
import PageSection from "@/components/shared/page-section";
import { Skeleton } from "@/components/ui/skeleton";
export default function Loading() {
	return (
		<>
			<Header />
			<PageSection className="max-w-4xl">
				<output>Memuatkan undian…</output>
				<Skeleton className="h-64" />
				<Skeleton className="h-10" />
				<Skeleton className="h-36" />
			</PageSection>
		</>
	);
}
