import { notFound, permanentRedirect, redirect } from "next/navigation";
import { Suspense } from "react";
import GetdoaFooter from "@/components/getdoa-footer";
import PageFooter from "@/components/layout/page-footer";
import PageHeader from "@/components/layout/page-header";
import { Header } from "@/components/shared/header";
import PageSection from "@/components/shared/page-section";
import {
	getInstitutionCategoryLabel,
	normalizeInstitutionCategory,
} from "@/lib/institution-categories";
import {
	getCurrentInstitutionBySlug,
	getInstitutionBySlug,
} from "@/lib/queries/institutions";
import { InstitutionPageClient } from "./page-client";

type Props = {
	searchParams: Promise<{ from?: string | string[] }>;
	params: Promise<{
		institution: string;
		slug: string;
	}>;
};

export default async function InstitutionPage(props: Props) {
	const [params, searchParams] = await Promise.all([
		props.params,
		props.searchParams,
	]);
	const fromSaved = searchParams.from === "simpan";
	const institution = await (fromSaved
		? getCurrentInstitutionBySlug(params.slug)
		: getInstitutionBySlug(params.slug));

	if (!institution) {
		notFound();
	}
	const category = normalizeInstitutionCategory(institution.category);
	if (params.institution !== category) {
		const canonicalPath = `/${category}/${encodeURIComponent(institution.slug)}`;
		if (fromSaved) redirect(`${canonicalPath}?from=simpan`);
		permanentRedirect(canonicalPath);
	}

	return (
		<>
			<Header />
			<main>
				<PageSection>
					<PageHeader
						title={institution.name}
						showTitle={false}
						parents={[
							{ label: "Laman Utama", href: "/" },
							{
								label: getInstitutionCategoryLabel(category),
								href: `/?category=${category}`,
							},
						]}
					/>
					<InstitutionPageClient institution={institution}>
						<Suspense fallback={null}>
							<GetdoaFooter />
						</Suspense>
					</InstitutionPageClient>
				</PageSection>
			</main>
			<PageFooter />
		</>
	);
}
