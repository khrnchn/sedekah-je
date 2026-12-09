export type InstitutionReviewDecision = "approved" | "rejected";

export type InstitutionReviewResult = {
	id: number;
	name: string;
	slug: string;
	category: string;
	state: string;
	city: string;
	contributorId: string | null;
};

export type ReviewInput = {
	telegramOperation?: { id: string; chatId: string; promptMessageId: number };
	institutionId: number;
	reviewerId: string;
	decision: InstitutionReviewDecision;
	adminNotes?: string;
	/**
	 * Version the reviewer loaded. When present, a contributor edit or review
	 * that landed in the meantime makes the decision fail instead of deciding a
	 * newer submission.
	 */
	expectedVersion?: string;
};

export type BatchReviewInput = {
	institutionIds: number[];
	reviewerId: string;
	decision: InstitutionReviewDecision;
	adminNotes?: string;
};

export type ReviewerRecord = {
	role: string;
	isActive: boolean;
	banned: boolean | null;
};

/**
 * Being an admin is not enough: a deactivated or banned account keeps its role
 * row, so both the single and the batch path have to check all three.
 */
export function assertActiveAdminReviewer(
	reviewer: ReviewerRecord | null,
): void {
	if (
		!reviewer ||
		reviewer.role !== "admin" ||
		!reviewer.isActive ||
		reviewer.banned
	) {
		throw new Error("Unauthorized: Active admin access required");
	}
}

type InstitutionReviewStore<Row extends InstitutionReviewResult> = {
	findReviewer: (reviewerId: string) => Promise<ReviewerRecord | null>;
	transitionPending: (input: ReviewInput) => Promise<Row | null>;
};

type InstitutionBatchReviewStore<Row extends InstitutionReviewResult> = {
	findReviewer: (reviewerId: string) => Promise<ReviewerRecord | null>;
	transitionManyPending: (input: BatchReviewInput) => Promise<Row[]>;
};

type InstitutionReviewEffects<Row extends InstitutionReviewResult> = {
	afterReview: (decision: InstitutionReviewDecision) => void;
	scheduleReviewEmails: (
		decision: InstitutionReviewDecision,
		rows: Row[],
	) => void;
};

function runReviewEffects<Row extends InstitutionReviewResult>(
	effects: InstitutionReviewEffects<Row>,
	decision: InstitutionReviewDecision,
	rows: Row[],
): void {
	try {
		effects.afterReview(decision);
	} catch (error) {
		console.error("[institution review] post-review effects failed", error);
	}
	try {
		effects.scheduleReviewEmails(decision, rows);
	} catch (error) {
		console.error("[institution review] email scheduling failed", error);
	}
}

export function createInstitutionReviewModule<
	Row extends InstitutionReviewResult,
>(dependencies: {
	store: InstitutionReviewStore<Row>;
	effects: InstitutionReviewEffects<Row>;
}) {
	return async function reviewPendingInstitution(
		input: ReviewInput,
	): Promise<Row> {
		const reviewer = await dependencies.store.findReviewer(input.reviewerId);
		assertActiveAdminReviewer(reviewer);

		const row = await dependencies.store.transitionPending(input);
		if (!row) throw new Error("Institution not found or not pending");

		runReviewEffects(dependencies.effects, input.decision, [row]);
		return row;
	};
}

/**
 * Batch counterpart. Same reviewer gate and same side effects as the single
 * path, but one guarded statement and one revalidation pass for the whole set.
 */
export function createInstitutionBatchReviewModule<
	Row extends InstitutionReviewResult,
>(dependencies: {
	store: InstitutionBatchReviewStore<Row>;
	effects: InstitutionReviewEffects<Row>;
}) {
	return async function reviewPendingInstitutions(
		input: BatchReviewInput,
	): Promise<Row[]> {
		const reviewer = await dependencies.store.findReviewer(input.reviewerId);
		assertActiveAdminReviewer(reviewer);

		if (input.institutionIds.length === 0) return [];

		const rows = await dependencies.store.transitionManyPending(input);
		if (rows.length === 0) return [];

		runReviewEffects(dependencies.effects, input.decision, rows);
		return rows;
	};
}
