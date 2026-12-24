import type { QuestAttemptStatus } from "@/db/quest_attempts";
import type { ExistingInstitution } from "@/lib/queries/institution-duplicate";

export type QuestStatus = "missing" | "in_review" | "has_qr";

// Mosques that stay listed but must not receive QR submissions, by JAIS id.
// 453: Masjid Darul Quran (under JAKIM), its QR is not meant to be shared.
const CLOSED_JAIS_IDS = new Set(["453"]);

export function isQuestSubmissionClosed(jaisId: string): boolean {
	return CLOSED_JAIS_IDS.has(jaisId);
}

export type LinkCandidate = {
	institutionId: number;
	attemptStatus: QuestAttemptStatus;
	institutionStatus: string;
	createdAt: Date;
};

export function deriveQuestStatus(input: {
	linkedInstitutionStatus: "approved" | "pending" | "rejected" | null;
	pendingAttempts: number;
}): QuestStatus {
	if (input.linkedInstitutionStatus === "approved") return "has_qr";
	return input.pendingAttempts > 0 ? "in_review" : "missing";
}

export function resolveQuestLink(
	currentInstitutionId: number | null,
	candidates: LinkCandidate[],
): number | null {
	const valid = candidates.filter(
		(candidate) =>
			candidate.attemptStatus === "approved" &&
			candidate.institutionStatus === "approved",
	);
	if (
		valid.some((candidate) => candidate.institutionId === currentInstitutionId)
	) {
		return currentInstitutionId;
	}
	valid.sort(
		(a, b) =>
			a.createdAt.getTime() - b.createdAt.getTime() ||
			a.institutionId - b.institutionId,
	);
	return valid[0]?.institutionId ?? null;
}

export function classifyQuestQr(input: {
	duplicate: { existingInstitution?: ExistingInstitution } | null;
	linkedToQuestMosqueId: number | null;
}):
	| { kind: "new" }
	| { kind: "existing"; institutionId: number }
	| { kind: "blocked" } {
	if (!input.duplicate) return { kind: "new" };
	const existing = input.duplicate.existingInstitution;
	if (existing?.status === "approved" && input.linkedToQuestMosqueId === null) {
		return { kind: "existing", institutionId: existing.id };
	}
	return { kind: "blocked" };
}
