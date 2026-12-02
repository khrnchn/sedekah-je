"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import { db } from "@/db";
import { qrReports } from "@/db/qr_reports";
import { requireAdminSession } from "@/lib/auth-helpers";
import type { QrReportStatus } from "@/lib/features/qr-report/reasons";

async function closeReport(formData: FormData, status: QrReportStatus) {
	const { session } = await requireAdminSession();

	const reportId = Number(formData.get("reportId"));
	if (!Number.isInteger(reportId) || reportId <= 0) {
		return;
	}

	// Only an open report can be closed, so a stale tab cannot overwrite a
	// decision another admin already made.
	await db
		.update(qrReports)
		.set({
			status,
			reviewedBy: session.user.id,
			reviewedAt: new Date(),
			updatedAt: new Date(),
		})
		.where(and(eq(qrReports.id, reportId), eq(qrReports.status, "open")));

	revalidateTag("qr-reports", "max");
	revalidateTag("qr-reports-count", "max");
	revalidatePath("/admin/reports");
}

export async function resolveQrReport(formData: FormData) {
	await closeReport(formData, "resolved");
}

export async function dismissQrReport(formData: FormData) {
	await closeReport(formData, "dismissed");
}
