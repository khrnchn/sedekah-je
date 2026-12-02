import { and, count, desc, eq, lt } from "drizzle-orm";
import { db } from "@/db";
import { institutions, qrReports, users } from "@/db/schema";
import { requireAdminSession } from "@/lib/auth-helpers";
import type { QrReportStatus } from "@/lib/features/qr-report/reasons";
import { unstable_cache } from "@/lib/unstable-cache";

const getOpenQrReportsCountInternal = unstable_cache(
	async () => {
		const result = await db
			.select({ count: count() })
			.from(qrReports)
			.where(eq(qrReports.status, "open"));

		return result[0]?.count || 0;
	},
	["open-qr-reports-count"],
	{
		revalidate: 60,
		tags: ["qr-reports", "qr-reports-count"],
	},
);

export async function getOpenQrReportsCount() {
	await requireAdminSession();
	return getOpenQrReportsCountInternal();
}

export type QrReportRow = {
	id: number;
	institutionId: number;
	institutionName: string;
	institutionSlug: string;
	institutionCategory: string;
	reason: string;
	note: string | null;
	reporterName: string | null;
	reporterEmail: string | null;
	createdAt: Date;
};

export const QR_REPORTS_PAGE_SIZE = 50;

export async function getQrReports(status: QrReportStatus, beforeId?: number) {
	await requireAdminSession();

	const conditions = [eq(qrReports.status, status)];
	if (beforeId) {
		conditions.push(lt(qrReports.id, beforeId));
	}

	return db
		.select({
			id: qrReports.id,
			institutionId: qrReports.institutionId,
			institutionName: institutions.name,
			institutionSlug: institutions.slug,
			institutionCategory: institutions.category,
			reason: qrReports.reason,
			note: qrReports.note,
			reporterName: users.name,
			reporterEmail: users.email,
			createdAt: qrReports.createdAt,
		})
		.from(qrReports)
		.innerJoin(institutions, eq(qrReports.institutionId, institutions.id))
		.leftJoin(users, eq(qrReports.reporterId, users.id))
		.where(and(...conditions))
		.orderBy(desc(qrReports.id))
		.limit(QR_REPORTS_PAGE_SIZE);
}
