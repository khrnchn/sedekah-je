import { and, eq, inArray, ne, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { revalidatePath, revalidateTag } from "next/cache";
import { after } from "next/server";
import { db } from "@/db";
import { institutions, users } from "@/db/schema";
import {
	queueApprovalEmails,
	sendTrackedApprovalEmail,
} from "@/lib/email/approval-delivery";
import { scheduleInstitutionEmail } from "@/lib/email/institution-notifications";
import {
	assertActiveAdminReviewer,
	createInstitutionBatchReviewModule,
	createInstitutionReviewModule,
	type InstitutionReviewDecision,
} from "@/lib/features/institution-review/review-core";
import { submissionVersion } from "@/lib/features/institution-review/submission-version";
import { STALE_SUBMISSION_MESSAGE } from "@/lib/features/institution-review/submission-version-messages";
import { schedulePartnerWebhooks } from "@/lib/features/partners/webhook-after";
import { syncQuestForInstitutions } from "@/lib/features/quest/sync";
import {
	appendReviewHistory,
	consumeReviewOperation,
	findReviewDuplicates,
} from "@/lib/integrations/telegram/review-operations";
import { toTitleCase } from "@/lib/utils";
import { telegramApprovalBlockers } from "./telegram-evidence";

function runReviewSideEffects(decision: InstitutionReviewDecision) {
	revalidatePath("/admin/institutions/pending", "page");
	revalidatePath(
		decision === "approved"
			? "/admin/institutions/approved"
			: "/admin/institutions/rejected",
		"page",
	);
	revalidatePath("/admin/dashboard", "page");
	revalidateTag("pending-institutions", "max");
	revalidateTag(
		decision === "approved" ? "approved-institutions" : "rejected-institutions",
		"max",
	);
	revalidateTag("institutions-count", "max");
	revalidateTag("dashboard-data", "max");
	revalidateTag("recent-activities", "max");
	revalidateTag("user-contributions", "max");
	revalidateTag("quest-mosques", "max");

	if (decision === "approved") {
		revalidateTag("institutions", "max");
		revalidateTag("leaderboard", "max");
	}
}

function scheduleApprovalEmail(row: typeof institutions.$inferSelect): void {
	workAfterResponse(async () => {
		try {
			await sendTrackedApprovalEmail(row.id);
		} catch {
			console.error("[approval email] Processing failed", {
				institutionId: row.id,
			});
		}
	});
}

function workAfterResponse(work: () => Promise<void>): void {
	try {
		after(work);
	} catch {
		void work();
	}
}

export async function undoInstitutionReview(input: {
	telegramOperation?: { id: string; chatId: string; promptMessageId: number };
	institutionId: number;
	reviewerId: string;
}): Promise<typeof institutions.$inferSelect | null> {
	assertActiveAdminReviewer(await findReviewer(input.reviewerId));

	const result = await db.transaction(async (tx) => {
		let undoHistory: Partial<typeof institutions.$inferInsert> = {};
		if (input.telegramOperation) {
			const { op, row } = await consumeReviewOperation(
				tx,
				input.telegramOperation,
				input.institutionId,
			);
			if (op.kind !== "undo") throw new Error("Invalid undo operation");
			undoHistory = {
				reviewMetadata: {
					...appendReviewHistory(
						row.reviewMetadata,
						input.reviewerId,
						"undo",
						{ status: row.status, adminNotes: row.adminNotes },
						{ status: "pending" },
					),
					evidence: undefined,
					differentInstitutions: undefined,
				},
			};
		}
		const [current] = await tx
			.select({ status: institutions.status })
			.from(institutions)
			.where(eq(institutions.id, input.institutionId))
			.limit(1);
		if (!current || current.status === "pending") return null;

		const [reverted] = await tx
			.update(institutions)
			.set({
				status: "pending",
				reviewedBy: null,
				reviewedAt: null,
				adminNotes: null,
				...undoHistory,
			})
			.where(
				and(
					eq(institutions.id, input.institutionId),
					eq(institutions.status, current.status),
				),
			)
			.returning();
		if (!reverted) return null;
		await syncQuestForInstitutions(tx, [reverted.id]);

		try {
			runReviewSideEffects(current.status as InstitutionReviewDecision);
		} catch {
			/* Long polling has no request cache. */
		}
		return reverted;
	});
	if (result?.onboardedPartnerId)
		schedulePartnerWebhooks({ institutionIds: [result.id] });
	return result;
}

export const reviewPendingInstitution = createInstitutionReviewModule({
	store: {
		findReviewer,
		async transitionPending(input) {
			return db.transaction(async (tx) => {
				let telegramHistory: Partial<typeof institutions.$inferInsert> = {};
				if (input.telegramOperation) {
					const { op, row } = await consumeReviewOperation(
						tx,
						input.telegramOperation,
						input.institutionId,
					);
					if (
						op.kind !== (input.decision === "approved" ? "approve" : "reject")
					)
						throw new Error("Invalid review operation");
					if (input.decision === "approved") {
						// Serialize Telegram approvals against the same QR payload.
						await tx.execute(
							sql`select pg_advisory_xact_lock(hashtext(${row.qrContent ?? ""}))`,
						);
						const blockers = telegramApprovalBlockers(
							row,
							await findReviewDuplicates(row, tx),
						);
						if (blockers.length) throw new Error(blockers.join("; "));
					}
					telegramHistory = {
						reviewMetadata: appendReviewHistory(
							row.reviewMetadata,
							input.reviewerId,
							input.decision,
							{ status: row.status, adminNotes: row.adminNotes },
							{ status: input.decision, adminNotes: input.adminNotes },
						),
					};
				}
				if (input.expectedVersion) {
					const [current] = await tx
						.select()
						.from(institutions)
						.where(eq(institutions.id, input.institutionId))
						.for("update")
						.limit(1);
					if (
						!current ||
						current.status !== "pending" ||
						submissionVersion(current) !== input.expectedVersion
					) {
						throw new Error(STALE_SUBMISSION_MESSAGE);
					}
				}
				// Applied here (not just the admin UI's manual "Capitalize" button)
				// so Telegram approvals, which skip the review form entirely, get
				// the same title-cased name/city/address.
				let titleCased: Partial<typeof institutions.$inferInsert> = {};
				if (input.decision === "approved") {
					const [current] = await tx
						.select({
							name: institutions.name,
							city: institutions.city,
							address: institutions.address,
						})
						.from(institutions)
						.where(
							and(
								eq(institutions.id, input.institutionId),
								eq(institutions.status, "pending"),
							),
						)
						.limit(1);
					if (current) {
						titleCased = {
							name: toTitleCase(current.name),
							city: toTitleCase(current.city),
							address: current.address
								? toTitleCase(current.address)
								: current.address,
						};
					}
				}

				const [updated] = await tx
					.update(institutions)
					.set({
						status: input.decision,
						reviewedBy: input.reviewerId,
						reviewedAt: new Date(),
						adminNotes: input.adminNotes,
						...titleCased,
						...telegramHistory,
					})
					.where(
						and(
							eq(institutions.id, input.institutionId),
							eq(institutions.status, "pending"),
						),
					)
					.returning();

				if (!updated) return null;
				if (input.decision === "approved") {
					await assertNoDuplicateQr(tx, [updated.id]);
					await queueApprovalEmails(tx, [updated.id]);
				}
				await syncQuestForInstitutions(tx, [updated.id]);
				return updated;
			});
		},
	},
	effects: {
		afterReview: runReviewSideEffects,
		scheduleReviewEmails: scheduleReviewNotifications,
	},
});

// Runs after the status update so two pending copies in one batch also collide.
// Throwing rolls the approval back.
async function assertNoDuplicateQr(
	tx: Pick<typeof db, "select">,
	approvedIds: number[],
) {
	if (approvedIds.length === 0) return;
	const other = alias(institutions, "other");
	const duplicates = await tx
		.select({ id: institutions.id, duplicateId: other.id })
		.from(institutions)
		.innerJoin(
			other,
			and(
				eq(other.qrContent, institutions.qrContent),
				ne(other.id, institutions.id),
				ne(other.status, "rejected"),
			),
		)
		.where(
			and(
				inArray(institutions.id, approvedIds),
				sql`trim(${institutions.qrContent}) <> ''`,
			),
		);
	if (duplicates.length) {
		throw new Error(
			`Duplicate QR: ${duplicates
				.map((row) => `#${row.id} matches #${row.duplicateId}`)
				.join(", ")}`,
		);
	}
}

async function findReviewer(reviewerId: string) {
	const [reviewer] = await db
		.select({
			role: users.role,
			isActive: users.isActive,
			banned: users.banned,
		})
		.from(users)
		.where(eq(users.id, reviewerId))
		.limit(1);
	return reviewer ?? null;
}

function scheduleReviewNotifications(
	decision: InstitutionReviewDecision,
	rows: (typeof institutions.$inferSelect)[],
): void {
	const institutionIds = rows
		.filter((row) => row.onboardedPartnerId)
		.map((row) => row.id);
	if (institutionIds.length) schedulePartnerWebhooks({ institutionIds });
	for (const row of rows) {
		if (decision === "approved") {
			scheduleApprovalEmail(row);
		} else if (row.reviewedAt) {
			scheduleInstitutionEmail({
				kind: "rejection",
				institutionId: row.id,
				reviewedAt: row.reviewedAt,
			});
		}
	}
}

/**
 * Move approved institutions back to rejected, e.g. duplicates caught after the
 * fact. Not a pending review, so it carries its own cache tags: the records are
 * leaving "approved" and the public listings have to drop them.
 */
export async function undoInstitutionApprovals(input: {
	institutionIds: number[];
	reviewerId: string;
	adminNotes?: string;
}): Promise<(typeof institutions.$inferSelect)[]> {
	assertActiveAdminReviewer(await findReviewer(input.reviewerId));
	if (input.institutionIds.length === 0) return [];

	const reverted = await db.transaction(async (tx) => {
		const updated = await tx
			.update(institutions)
			.set({
				status: "rejected",
				reviewedBy: input.reviewerId,
				reviewedAt: new Date(),
				adminNotes: input.adminNotes || "Approval undone (duplicate)",
			})
			.where(
				and(
					inArray(institutions.id, input.institutionIds),
					eq(institutions.status, "approved"),
				),
			)
			.returning();

		await syncQuestForInstitutions(
			tx,
			updated.map((row) => row.id),
		);
		return updated;
	});

	if (reverted.length === 0) return [];
	const institutionIds = reverted
		.filter((row) => row.onboardedPartnerId)
		.map((row) => row.id);
	if (institutionIds.length) schedulePartnerWebhooks({ institutionIds });

	revalidatePath("/admin/institutions/approved", "page");
	revalidatePath("/admin/institutions/rejected", "page");
	revalidatePath("/admin/dashboard", "page");
	revalidateTag("approved-institutions", "max");
	revalidateTag("rejected-institutions", "max");
	revalidateTag("institutions-count", "max");
	revalidateTag("institutions-data", "max");
	revalidateTag("institutions", "max"); // Homepage cache
	revalidateTag("ramadhan-campaign", "max");
	revalidateTag("quest-mosques", "max");
	revalidateTag("dashboard-data", "max");
	revalidateTag("recent-activities", "max");
	revalidateTag("user-contributions", "max");

	return reverted;
}

export const reviewPendingInstitutions = createInstitutionBatchReviewModule({
	store: {
		findReviewer,
		async transitionManyPending(input) {
			return db.transaction(async (tx) => {
				// The status guard lives in the WHERE, not in a prior read, so two
				// concurrent reviews of the same institution cannot both apply.
				const updated = await tx
					.update(institutions)
					.set({
						status: input.decision,
						reviewedBy: input.reviewerId,
						reviewedAt: new Date(),
						adminNotes: input.adminNotes,
					})
					.where(
						and(
							inArray(institutions.id, input.institutionIds),
							eq(institutions.status, "pending"),
						),
					)
					.returning();

				if (input.decision === "approved") {
					const ids = updated.map((row) => row.id);
					await assertNoDuplicateQr(tx, ids);
					await queueApprovalEmails(tx, ids);
				}
				await syncQuestForInstitutions(
					tx,
					updated.map((row) => row.id),
				);
				return updated;
			});
		},
	},
	effects: {
		afterReview: runReviewSideEffects,
		scheduleReviewEmails: scheduleReviewNotifications,
	},
});
