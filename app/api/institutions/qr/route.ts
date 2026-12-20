import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { institutions } from "@/db/schema";
import { normalizeInstitutionCategory } from "@/lib/institution-categories";

export async function GET(request: Request) {
	const id = Number(new URL(request.url).searchParams.get("id"));
	const headers = { "Cache-Control": "private, no-store" };
	if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647)
		return new Response(null, { status: 400, headers });
	const [row] = await db
		.select({
			id: institutions.id,
			name: institutions.name,
			city: institutions.city,
			state: institutions.state,
			slug: institutions.slug,
			category: institutions.category,
			qrContent: institutions.qrContent,
			qrImage: institutions.qrImage,
			supportedPayment: institutions.supportedPayment,
		})
		.from(institutions)
		.where(and(eq(institutions.id, id), eq(institutions.status, "approved")))
		.limit(1);
	if (!row || !(row.qrContent || row.qrImage))
		return new Response(null, { status: 404, headers });
	return Response.json(
		{ ...row, category: normalizeInstitutionCategory(row.category) },
		{ headers },
	);
}
