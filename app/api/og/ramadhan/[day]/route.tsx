import { and, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { clock, visible } from "@/app/ramadhan/_lib/clock";
import { institutionOgImage } from "@/components/institution/institution-og-image";
import { db } from "@/db";
import { institutions, ramadhanCampaigns } from "@/db/schema";

export const runtime = "nodejs";

export async function GET(
	req: NextRequest,
	{ params }: { params: Promise<{ day: string }> },
) {
	const { day } = await params;
	const dayNum = Number.parseInt(day ?? "1", 10);
	const year =
		Number.parseInt(req.nextUrl.searchParams.get("year") ?? "", 10) ||
		new Date().getFullYear();

	if (dayNum < 1 || dayNum > 30) {
		return new Response("Invalid day", { status: 400 });
	}

	const [row] = await db
		.select({
			dayNumber: ramadhanCampaigns.dayNumber,
			institutionName: institutions.name,
			qrContent: institutions.qrContent,
			qrImage: institutions.qrImage,
			supportedPayment: institutions.supportedPayment,
		})
		.from(ramadhanCampaigns)
		.innerJoin(
			institutions,
			eq(ramadhanCampaigns.institutionId, institutions.id),
		)
		.where(
			and(
				visible,
				eq(institutions.status, "approved"),
				eq(institutions.isActive, true),
				eq(ramadhanCampaigns.year, year),
				eq(ramadhanCampaigns.dayNumber, dayNum),
			),
		)
		.limit(1);

	if (!row) {
		return new Response("Not found", { status: 404 });
	}

	const syawal =
		year === 2027 && dayNum === 30 && (await clock()).duration === 29;
	const details = {
		name: row.institutionName,
		tag:
			"30 Hari 30 QR · " + (syawal ? "1 Syawal" : `Hari ke-${dayNum} Ramadan`),
		payment: row.supportedPayment?.[0] ?? "duitnow",
	};
	if (row.qrContent)
		return institutionOgImage({ ...details, qrContent: row.qrContent });
	if (!row.qrImage) return new Response("No QR available", { status: 404 });
	const qrImage = row.qrImage.startsWith("http")
		? row.qrImage
		: `https://sedekah.je/${row.qrImage.replace(/^\//, "")}`;
	return institutionOgImage({ ...details, qrImage });
}
