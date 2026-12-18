import type { PaymentOption } from "@/app/types/institutions";

export const SAVED_INSTITUTIONS_KEY = "sedekah-je:saved-institutions";
export const MAX_SAVED_INSTITUTIONS = 100;

export type SavedInstitution = {
	/** Missing on bookmarks saved before Friday reminders needed it. */
	id?: number;
	slug: string;
	name: string;
	category: string;
	city: string;
	state: string;
	qrContent: string | null;
	qrImage: string | null;
	supportedPayment: PaymentOption[] | null;
	savedAt: number;
};

export type SavedInstitutionInput = Omit<SavedInstitution, "savedAt">;

function isSavedInstitution(value: unknown): value is SavedInstitution {
	if (!value || typeof value !== "object") return false;

	const candidate = value as Record<string, unknown>;

	return (
		(candidate.id === undefined ||
			(Number.isSafeInteger(candidate.id) && Number(candidate.id) > 0)) &&
		typeof candidate.slug === "string" &&
		candidate.slug.length > 0 &&
		typeof candidate.name === "string" &&
		typeof candidate.category === "string" &&
		typeof candidate.city === "string" &&
		typeof candidate.state === "string" &&
		(candidate.qrContent === null || typeof candidate.qrContent === "string") &&
		(candidate.qrImage === null || typeof candidate.qrImage === "string") &&
		(candidate.supportedPayment === null ||
			Array.isArray(candidate.supportedPayment)) &&
		typeof candidate.savedAt === "number"
	);
}

/** Tolerates old or hand-edited storage: drop anything malformed or duplicated. */
export function parseSavedInstitutions(raw: string | null): SavedInstitution[] {
	if (!raw) return [];

	let parsed: unknown;
	try {
		parsed = JSON.parse(raw);
	} catch {
		return [];
	}

	if (!Array.isArray(parsed)) return [];

	const seen = new Set<string>();
	const saved: SavedInstitution[] = [];

	for (const item of parsed) {
		if (!isSavedInstitution(item) || seen.has(item.slug)) continue;
		seen.add(item.slug);
		saved.push(item);
		if (saved.length === MAX_SAVED_INSTITUTIONS) break;
	}

	return saved;
}

export function toggleSavedInstitution(
	list: SavedInstitution[],
	institution: SavedInstitutionInput,
	now = Date.now(),
): SavedInstitution[] {
	if (list.some((saved) => saved.slug === institution.slug)) {
		return list.filter((saved) => saved.slug !== institution.slug);
	}

	// Keep the existing storage format for older clients, but do not save QR copies.
	const bookmark: SavedInstitution = {
		...institution,
		qrContent: null,
		qrImage: null,
		supportedPayment: null,
		savedAt: now,
	};
	return [bookmark, ...list].slice(0, MAX_SAVED_INSTITUTIONS);
}
