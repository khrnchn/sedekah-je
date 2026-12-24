import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { institutions } from "@/db/institutions";
import {
	authenticatePartner,
	consumePartnerRate,
} from "@/lib/features/partners/store";
import { createSubmissionStatusHandler } from "@/lib/features/partners/submission-status";

export const runtime = "nodejs";

export const GET = createSubmissionStatusHandler({
	authenticate: authenticatePartner,
	consume: (partnerId) =>
		consumePartnerRate(`submission-status:${partnerId}`, 120),
	load: async (id, partnerId) => {
		const [submission] = await db
			.select({
				id: institutions.id,
				status: institutions.status,
				reviewedAt: institutions.reviewedAt,
				category: institutions.category,
				slug: institutions.slug,
			})
			.from(institutions)
			.where(
				and(
					eq(institutions.id, id),
					eq(institutions.onboardedPartnerId, partnerId),
				),
			);
		return submission;
	},
});
