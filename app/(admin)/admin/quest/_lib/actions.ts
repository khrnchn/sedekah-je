"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { reviewExistingQuestAttempt } from "@/app/(admin)/admin/quest/_lib/review";
import { db } from "@/db";
import { requireAdminSession } from "@/lib/auth-helpers";

export type QuestReviewState =
	| { status: "idle" }
	| { status: "success"; message: string }
	| { status: "error"; message: string };

export async function reviewQuestAttempt(
	_prev: QuestReviewState,
	formData: FormData,
): Promise<QuestReviewState> {
	const attemptId = Number(formData.get("id"));
	const decision = formData.get("decision");

	if (!Number.isInteger(attemptId) || attemptId < 1) {
		return { status: "error", message: "Invalid quest attempt." };
	}
	if (decision !== "approved" && decision !== "rejected") {
		return { status: "error", message: "Invalid decision." };
	}

	try {
		const { session } = await requireAdminSession();

		// A listing already linked to another mosque is rejected instead of approved.
		const result = await db.transaction((tx) =>
			reviewExistingQuestAttempt(tx, attemptId, decision, session.user.id),
		);

		revalidateTag("quest-mosques", "max");
		revalidatePath("/admin/quest", "page");

		if (result === "already_linked") {
			return {
				status: "error",
				message:
					"That listing is already linked to another mosque, so the attempt was rejected.",
			};
		}
		if (result === "not_pending") {
			return {
				status: "error",
				message: "This attempt was already reviewed.",
			};
		}

		return {
			status: "success",
			message:
				decision === "approved"
					? "Attempt approved and the listing is linked."
					: "Attempt rejected.",
		};
	} catch (error) {
		console.error("Error reviewing quest attempt:", error);
		return { status: "error", message: "Failed to review the quest attempt." };
	}
}
