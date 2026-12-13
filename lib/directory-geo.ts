import { getDistance } from "geolib";

type Coordinates = [number, number];
export type Area = {
	kind: "area";
	south: number;
	west: number;
	north: number;
	east: number;
};
export type GeoFilter =
	| Area
	| { kind: "nearby"; center: Coordinates; radius: 1 | 5 | 10 };
export const region: Area = {
	kind: "area",
	south: 0.5,
	west: 99,
	north: 7.6,
	east: 120,
};

function inside([lat, lng]: Coordinates, area: Area) {
	return (
		lat >= area.south &&
		lat <= area.north &&
		lng >= area.west &&
		lng <= area.east
	);
}

export function geographicResults<T extends { coords?: Coordinates }>(
	places: T[],
	filter: GeoFilter | null,
) {
	const results: (T & { coords: Coordinates; distance?: number })[] = [];
	for (const place of places) {
		const coords = place.coords;
		if (!coords || !inside(coords, region)) continue;
		if (filter?.kind === "area" && !inside(coords, filter)) continue;
		if (filter?.kind === "nearby") {
			const distance = distanceInMetres(filter.center, coords);
			if (distance <= filter.radius * 1000)
				results.push({ ...place, coords, distance });
		} else results.push({ ...place, coords });
	}
	if (filter?.kind === "nearby")
		results.sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0));
	return results;
}

export function nearestInstitution<T extends { coords: Coordinates }>(
	places: T[],
	center: Coordinates,
) {
	let nearest: (T & { distance: number }) | undefined;
	for (const place of places) {
		const distance = distanceInMetres(center, place.coords);
		if (!nearest || distance < nearest.distance)
			nearest = { ...place, distance };
	}
	return nearest;
}

function distanceInMetres(
	[latitude, longitude]: Coordinates,
	coords: Coordinates,
) {
	// Map coordinates are latitude first. Geolib array inputs are longitude first.
	return getDistance(
		{ latitude, longitude },
		{ latitude: coords[0], longitude: coords[1] },
		0.01,
	);
}
