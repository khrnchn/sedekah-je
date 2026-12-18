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
	getCurrentInstitutionById,
	getCurrentInstitutionBySlug,
	getInstitutionBySlug,
} from "@/lib/queries/institutions";
import { resolveInstitutionRequest } from "./_lib/resolve-institution";
import { InstitutionPageClient } from "./page-client";

type Props = {
	searchParams: Promise<{
		from?: string | string[];
		jumaat?: string | string[];
	}>;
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
	const outcome = await resolveInstitutionRequest(
		{ params, searchParams },
		{
			cachedBySlug: getInstitutionBySlug,
			currentBySlug: getCurrentInstitutionBySlug,
			currentById: getCurrentInstitutionById,
		},
	);

	if (outcome.kind === "notFound") notFound();
	if (outcome.kind === "redirect") {
		if (outcome.permanent) permanentRedirect(outcome.path);
		redirect(outcome.path);
	}
	const { institution } = outcome;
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
