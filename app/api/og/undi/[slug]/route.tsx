import { sql } from "drizzle-orm";
import { selectable } from "@/app/ramadhan/undi/store";
import {
	campaignOgImage,
	candidateOgImage,
} from "@/components/voting-og-image";
import { db } from "@/db";
export async function GET(
	_: Request,
	{ params }: { params: Promise<{ slug: string }> },
) {
	const { slug } = await params;
	if (slug === "_") return campaignOgImage();
	const [row] = await db.execute<{ name: string; city: string; state: string }>(
		sql`select name,city,state from institutions i where slug=${slug} and ${selectable}`,
	);
	return row ? candidateOgImage(row) : new Response(null, { status: 404 });
}
