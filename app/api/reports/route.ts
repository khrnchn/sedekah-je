import { and, count, eq, gte } from "drizzle-orm";
import { headers } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/db";
import { institutions } from "@/db/institutions";
import { qrReports } from "@/db/qr_reports";
import { qrReportSchema } from "@/lib/features/qr-report/validations";

/** Signed-in reporters may file this many reports in a rolling day. */
const REPORTS_PER_DAY = 5;
/** The same problem on the same institution is only queued once per day. */
const DUPLICATE_WINDOW_MS = 24 * 60 * 60 * 1000;

function json(body: Record<string, unknown>, status = 200) {
	return NextResponse.json(body, {
		status,
		headers: { "Cache-Control": "no-store" },
	});
}

export async function POST(request: NextRequest) {
	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return json({ error: "Permintaan tidak sah." }, 400);
	}

	const parsed = qrReportSchema.safeParse(body);
	if (!parsed.success) {
		return json({ error: "Sila pilih jenis masalah yang sah." }, 400);
	}

	const { institutionId, reason, note, website } = parsed.data;

	// Honeypot: answer as if it worked so bots learn nothing.
	if (website) {
		return json({ ok: true });
	}

	const [institution] = await db
		.select({ id: institutions.id })
		.from(institutions)
		.where(
			and(
				eq(institutions.id, institutionId),
				eq(institutions.status, "approved"),
			),
		)
		.limit(1);

	if (!institution) {
		return json({ error: "Institusi tidak dijumpai." }, 404);
	}

	const windowStart = new Date(Date.now() - DUPLICATE_WINDOW_MS);

	const [duplicate] = await db
		.select({ id: qrReports.id })
		.from(qrReports)
		.where(
			and(
				eq(qrReports.institutionId, institutionId),
				eq(qrReports.reason, reason),
				eq(qrReports.status, "open"),
				gte(qrReports.createdAt, windowStart),
			),
		)
		.limit(1);

	if (duplicate) {
		return json({ ok: true, duplicate: true });
	}

	const session = await auth.api.getSession({ headers: await headers() });
	const reporterId = session?.user.id ?? null;

	if (reporterId) {
		const [{ value }] = await db
			.select({ value: count() })
			.from(qrReports)
			.where(
				and(
					eq(qrReports.reporterId, reporterId),
					gte(qrReports.createdAt, windowStart),
				),
			);

		if (value >= REPORTS_PER_DAY) {
			return json(
				{
					error: "Anda telah mencapai had laporan harian. Sila cuba lagi esok.",
				},
				429,
			);
		}
	}

	await db.insert(qrReports).values({
		institutionId,
		reason,
		note: note?.trim() ? note.trim() : null,
		reporterId,
	});

	return json({ ok: true }, 201);
}
