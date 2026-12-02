import type { Metadata, ResolvingMetadata } from "next";
import { permanentRedirect } from "next/navigation";
import { getInstitutionBySlug } from "@/lib/queries/institutions";

type LayoutProps = {
	params: Promise<{
		institution: string;
		slug: string;
	}>;
};

export async function generateMetadata(
	props: LayoutProps,
	parent: ResolvingMetadata,
): Promise<Metadata> {
	const params = await props.params;
	const slug = params.slug;

	const institution = await getInstitutionBySlug(slug);

	if (!institution) {
		return {
			title: "Not Found",
			robots: {
				index: false,
				follow: false,
			},
		};
	}

	const baseUrl = "https://sedekah.je";
	const canonicalUrl = `${baseUrl}/${institution.category}/${institution.slug}`;
	const previousImages = (await parent).openGraph?.images || [];

	return {
		title: `${institution.name} - Sedekah Digital`,
		description: `Salurkan sumbangan anda kepada ${institution.name} melalui Sedekah Je dengan hanya satu imbasan QR.`,
		alternates: {
			canonical: canonicalUrl,
		},
		openGraph: {
			title: `Sedekah untuk ${institution.name}`,
			description: `Jom #Sedekahje untuk ${institution.name}. Platform digital untuk memudahkan sumbangan anda.`,
			url: canonicalUrl,
			images: [`${baseUrl}/api/og/${slug}`, ...previousImages],
			locale: "ms_MY",
			type: "website",
		},
		twitter: {
			card: "summary_large_image",
			title: institution.name,
			site: "@sedekahje",
			description: `Jom #Sedekahje untuk ${institution.name}. Platform digital untuk memudahkan sumbangan anda.`,
			images: [`${baseUrl}/api/og/${slug}`],
		},
	};
}

export default async function InstitutionLayout(
	props: LayoutProps & { children: React.ReactNode },
) {
	const params = await props.params;

	const { children } = props;

	const institution = await getInstitutionBySlug(params.slug);

	if (institution && params.institution !== institution.category) {
		permanentRedirect(`/${institution.category}/${institution.slug}`);
	}

	return (
		<>
			{institution && (
				<script
					id="institution-jsonld"
					type="application/ld+json"
					// biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD structured data is safe
					dangerouslySetInnerHTML={{
						__html: JSON.stringify({
							"@context": "https://schema.org",
							"@type": "Organization",
							name: institution.name,
							url: `https://sedekah.je/${institution.category}/${institution.slug}`,
							description: `Platform digital untuk sumbangan melalui QR kepada ${institution.name}`,
						}).replace(/</g, "\\u003c"),
					}}
				/>
			)}
			{children}
		</>
	);
}
