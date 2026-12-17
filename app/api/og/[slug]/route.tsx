import type { NextRequest } from "next/server";
import { institutionOgImage } from "@/components/institution/institution-og-image";
import { locationLabel } from "@/components/og-card";
import { getInstitutionBySlug } from "@/lib/queries/institutions";

export const runtime = "nodejs";

export async function GET(
	_req: NextRequest,
	props: { params: Promise<{ slug: string }> },
) {
	const params = await props.params;
	const institution = await getInstitutionBySlug(params.slug);

	if (
		!institution?.qrContent ||
		!institution?.supportedPayment ||
		institution.supportedPayment.length === 0
	) {
		return new Response("Not found", { status: 404 });
	}

	return institutionOgImage({
		name: institution.name,
		location: locationLabel(institution.city, institution.state),
		qrContent: institution.qrContent,
		payment: institution.supportedPayment[0],
	});
}
