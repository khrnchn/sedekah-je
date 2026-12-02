import { notFound } from "next/navigation";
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
import { getInstitutionBySlug } from "@/lib/queries/institutions";
import { InstitutionPageClient } from "./page-client";

type Props = {
	params: Promise<{
		slug: string;
	}>;
};

export default async function InstitutionPage(props: Props) {
	const params = await props.params;
	const institution = await getInstitutionBySlug(params.slug);

	if (!institution) {
		notFound();
	}
	const category = normalizeInstitutionCategory(institution.category);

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
