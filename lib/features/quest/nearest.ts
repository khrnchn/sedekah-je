export type QuestPoint = [number, number];

// Great-circle distance in kilometres. [lat, lng] pairs, matching quest_mosques.
export function haversineKm(a: QuestPoint, b: QuestPoint): number {
	const toRad = (deg: number) => (deg * Math.PI) / 180;
	const dLat = toRad(b[0] - a[0]);
	const dLon = toRad(b[1] - a[1]);
	const h =
		Math.sin(dLat / 2) ** 2 +
		Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLon / 2) ** 2;
	return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/**
 * Sort items nearest-first from `origin`, dropping items without coordinates.
 * Ties fall back to the item's name so the order is stable.
 */
export function nearestByDistance<
	T extends { name: string; coords: QuestPoint | null },
>(items: T[], origin: QuestPoint, limit: number): T[] {
	return items
		.filter((item): item is T & { coords: QuestPoint } => item.coords !== null)
		.map((item) => ({ item, distance: haversineKm(origin, item.coords) }))
		.sort(
			(a, b) =>
				a.distance - b.distance || a.item.name.localeCompare(b.item.name),
		)
		.slice(0, limit)
		.map(({ item }) => item);
}
