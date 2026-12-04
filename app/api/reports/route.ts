import { and, count, eq, gte, isNull, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/db";
import { bankAccounts } from "@/db/bank_accounts";
import { institutions } from "@/db/institutions";
import { qrReports } from "@/db/qr_reports";
import { checkReportRequestLimit } from "@/lib/features/qr-report/rate-limit";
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

/** Railway and Cloudflare put the client first in x-forwarded-for. */
function clientAddress(request: NextRequest) {
	const forwarded = request.headers.get("x-forwarded-for");
	return (
		forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || null
	);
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

	const { institutionId, reason, bankAccountId, note, website } = parsed.data;

	// Honeypot: answer as if it worked so bots learn nothing.
	if (website) {
		return json({ ok: true });
	}

	// Throttle before touching the database. Skipped when the proxy supplies
	// no address, so a misconfigured deployment does not share one bucket.
	const address = clientAddress(request);
	if (address && !checkReportRequestLimit(address)) {
		return json(
			{ error: "Terlalu banyak laporan. Sila cuba lagi sebentar lagi." },
			429,
		);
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

	if (bankAccountId) {
		const [bankAccount] = await db
			.select({ id: bankAccounts.id })
			.from(bankAccounts)
			.where(
				and(
					eq(bankAccounts.id, bankAccountId),
					eq(bankAccounts.institutionId, institutionId),
					eq(bankAccounts.status, "approved"),
				),
			)
			.limit(1);

		if (!bankAccount) {
			return json({ error: "Akaun bank tidak dijumpai." }, 404);
		}
	}

	const windowStart = new Date(Date.now() - DUPLICATE_WINDOW_MS);
	const session = await auth.api.getSession({ headers: await headers() });
	const reporterId = session?.user.id ?? null;

	const outcome = await db.transaction(async (tx) => {
		// Serialize identical reports so two concurrent requests cannot both
		// queue the same problem. Locks are taken in a fixed order to avoid
		// deadlocks: institution+reason first, then reporter.
		await tx.execute(
			sql`select pg_advisory_xact_lock(hashtext(${`qr-report:${institutionId}:${reason}:${bankAccountId ?? "none"}`}))`,
		);

		const duplicateConditions = [
			eq(qrReports.institutionId, institutionId),
			eq(qrReports.reason, reason),
			eq(qrReports.status, "open"),
			gte(qrReports.createdAt, windowStart),
			bankAccountId
				? eq(qrReports.bankAccountId, bankAccountId)
				: isNull(qrReports.bankAccountId),
		];

		const [duplicate] = await tx
			.select({ id: qrReports.id })
			.from(qrReports)
			.where(and(...duplicateConditions))
			.limit(1);

		if (duplicate) {
			return { duplicate: true as const };
		}

		if (reporterId) {
			await tx.execute(
				sql`select pg_advisory_xact_lock(hashtext(${`qr-report-user:${reporterId}`}))`,
			);

			const [{ value }] = await tx
				.select({ value: count() })
				.from(qrReports)
				.where(
					and(
						eq(qrReports.reporterId, reporterId),
						gte(qrReports.createdAt, windowStart),
					),
				);

			if (value >= REPORTS_PER_DAY) {
				return { limited: true as const };
			}
		}

		await tx.insert(qrReports).values({
			institutionId,
			reason,
			bankAccountId: bankAccountId ?? null,
			note: note?.trim() ? note.trim() : null,
			reporterId,
		});

		return { ok: true as const };
	});

	if ("duplicate" in outcome) {
		return json({ ok: true, duplicate: true });
	}

	if ("limited" in outcome) {
		return json(
			{
				error: "Anda telah mencapai had laporan harian. Sila cuba lagi esok.",
			},
			429,
		);
	}

	return json({ ok: true }, 201);
}
