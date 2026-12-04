import type { Metadata } from "next";
import { Suspense } from "react";
import { RamadhanBanner } from "@/components/ramadhan-banner";
import { Header } from "@/components/shared/header";
import { Skeleton } from "@/components/ui/skeleton";
import { getPublicInstitutionsPage } from "@/lib/queries/institutions";
import { PageClient } from "./page-client";

export const metadata: Metadata = { alternates: { canonical: "/" } };

type SearchParams = {
	search?: string;
	category?: string;
	state?: string;
	bank?: string;
	page?: string;
};

type Props = {
	searchParams: Promise<SearchParams>;
};

export default async function Home(props: Props) {
	const searchParams = await props.searchParams;
	const initialResult = await getPublicInstitutionsPage({
		search: searchParams.search,
		category: searchParams.category,
		state: searchParams.state,
		bank: searchParams.bank,
		page: 1,
		limit: 50,
	});

	return (
		<>
			<Header />
			<main>
				<Suspense fallback={<HomeLoading />}>
					<PageClient
						initialResult={initialResult}
						initialSearchParams={searchParams}
						banner={
							<Suspense fallback={null}>
								<RamadhanBanner />
							</Suspense>
						}
					/>
				</Suspense>
			</main>
		</>
	);
}

function HomeLoading() {
	return (
		<div className="mx-auto grid max-w-7xl grid-cols-2 gap-2.5 px-4 pt-40 sm:grid-cols-3 sm:gap-3 sm:px-6 md:grid-cols-4 lg:px-8">
			{Array.from({ length: 12 }).map((_, idx) => (
				<Skeleton key={idx} className="aspect-[4/5] rounded-xl" />
			))}
		</div>
	);
}
