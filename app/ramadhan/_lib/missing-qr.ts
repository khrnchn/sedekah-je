import {
	nearestByDistance,
	type QuestPoint,
} from "@/lib/features/quest/nearest";
import type { QuestStatus } from "@/lib/features/quest/rules";

/** The subset of a Quest mosque that the Ramadhan missing-QR block needs. */
export type MissingQrMosque = {
	id: number;
	name: string;
	district: string;
	districtSlug: string;
	coords: QuestPoint | null;
	status: QuestStatus;
};

// Generous bounds around the Selangor district polygons. This is only the
// cheap first gate; the district polygons decide whether a position is really
// in Selangor, so Kuala Lumpur and Putrajaya stay out.
export const SELANGOR_BOUNDS = {
	minLat: 2.5,
	maxLat: 3.95,
	minLng: 100.7,
	maxLng: 102.05,
} as const;

export function isInsideSelangorBounds(lat: number, lng: number): boolean {
	return (
		lat >= SELANGOR_BOUNDS.minLat &&
		lat <= SELANGOR_BOUNDS.maxLat &&
		lng >= SELANGOR_BOUNDS.minLng &&
		lng <= SELANGOR_BOUNDS.maxLng
	);
}

/**
 * Nearest 1-3 mosques that still need a QR. Mosques with a QR, or without
 * coordinates, never make the cut.
 */
export function selectNearestMissingMosques(
	mosques: MissingQrMosque[],
	origin: QuestPoint,
	limit = 3,
): MissingQrMosque[] {
	return nearestByDistance(
		mosques.filter((mosque) => mosque.status !== "has_qr"),
		origin,
		limit,
	);
}
