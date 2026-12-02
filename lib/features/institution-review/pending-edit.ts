import type { ReviewMetadata } from "@/lib/features/institution-review/telegram-evidence";

type LocationFields = {
	name: string;
	city: string;
	state: string;
	coords: [number, number] | null;
};

const sameCoords = (
	a: [number, number] | null,
	b: [number, number] | null,
): boolean => !!a && !!b && a[0] === b[0] && a[1] === b[1];

const sameText = (a: string, b: string) =>
	a.trim().toLowerCase() === b.trim().toLowerCase();

export type PendingEditLocation = {
	coords: [number, number] | null;
	shouldGeocode: boolean;
};

/**
 * Keeps an existing pin when only non-location fields change. If the name, city
 * or state changed, an unchanged pin is treated as stale and geocoding is rerun;
 * a pin the contributor actually moved is always used.
 */
export function resolvePendingEditLocation(input: {
	existing: LocationFields;
	submitted: LocationFields;
}): PendingEditLocation {
	const locationChanged =
		!sameText(input.existing.name, input.submitted.name) ||
		!sameText(input.existing.city, input.submitted.city) ||
		!sameText(input.existing.state, input.submitted.state);

	if (input.submitted.coords) {
		if (
			locationChanged &&
			sameCoords(input.existing.coords, input.submitted.coords)
		) {
			return { coords: null, shouldGeocode: true };
		}
		return { coords: input.submitted.coords, shouldGeocode: false };
	}

	if (locationChanged) {
		return { coords: null, shouldGeocode: true };
	}

	return { coords: input.existing.coords, shouldGeocode: false };
}

/**
 * Removes review evidence that described the previous QR/location, while
 * keeping review history, holds and the bound Telegram card.
 */
export function invalidateReviewEvidence(
	metadata: ReviewMetadata | null | undefined,
): ReviewMetadata | null {
	if (!metadata) return null;
	return {
		...metadata,
		evidence: undefined,
		differentInstitutions: undefined,
		analysis: undefined,
	};
}
