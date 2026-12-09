import { eq } from "drizzle-orm";
import { after } from "next/server";
import { db } from "@/db";
import { institutions, users } from "@/db/schema";
import { env } from "@/env";
import { siteBaseUrl } from "@/lib/constants";
import { sendInstitutionTemplate } from "./institution-template";

type InstitutionEmail =
	| { kind: "receipt"; institutionId: number }
	| { kind: "rejection"; institutionId: number; reviewedAt: Date };

export function scheduleInstitutionEmail(notification: InstitutionEmail): void {
	const { kind, institutionId } = notification;
	const apiKey = env.MAILERSEND_API_KEY;
	const templateId =
		kind === "receipt"
			? env.MAILERSEND_SUBMISSION_RECEIPT_TEMPLATE_ID
			: env.MAILERSEND_REJECTION_TEMPLATE_ID;
	if (!apiKey || !templateId) return;

	const send = async () => {
		try {
			const [record] = await db
				.select({
					recipientEmail: users.email,
					recipientName: users.name,
					institutionName: institutions.name,
					status: institutions.status,
					adminNotes: institutions.adminNotes,
					reviewedAt: institutions.reviewedAt,
				})
				.from(institutions)
				.innerJoin(users, eq(institutions.contributorId, users.id))
				.where(eq(institutions.id, institutionId))
				.limit(1);
			if (!record?.recipientEmail) return;

			if (notification.kind === "receipt") {
				if (record.status !== "pending") return;
			} else if (
				record.status !== "rejected" ||
				record.reviewedAt?.getTime() !== notification.reviewedAt.getTime()
			) {
				return;
			}

			const result = await sendInstitutionTemplate({
				apiKey,
				templateId,
				recipientEmail: record.recipientEmail,
				recipientName: record.recipientName,
				subject:
					kind === "receipt"
						? "Submission anda telah diterima – SedekahJe"
						: "Submission anda tidak diluluskan – SedekahJe",
				personalization:
					kind === "receipt"
						? { institutionName: record.institutionName }
						: {
								institutionName: record.institutionName,
								adminNotes:
									record.adminNotes?.trim() || "Tiada catatan tambahan.",
								editLink: `${siteBaseUrl}/my-contributions`,
							},
			});
			if (!result.ok) {
				console.error("[institution email] Send failed", {
					kind,
					institutionId,
					error: result.error,
				});
			}
		} catch {
			console.error("[institution email] Processing failed", {
				kind,
				institutionId,
			});
		}
	};

	try {
		after(send);
	} catch {
		void send();
	}
}
