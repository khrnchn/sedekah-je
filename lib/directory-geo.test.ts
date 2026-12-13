import assert from "node:assert/strict";
import { test } from "node:test";
import { geographicResults, type GeoFilter } from "./directory-geo";

const places = [0.06, 0.02, 0.005, 0.11, 0].map((delta, id) => ({
	id,
	coords: [3 + delta, 101] as [number, number],
}));
const ids = (filter: GeoFilter) =>
	geographicResults(places, filter).map((p) => p.id);
test("nearby sorts by distance and widens the radius without changing source order", () => {
	const nearby: GeoFilter = { kind: "nearby", center: [3, 101], radius: 5 };
	assert.deepEqual(ids({ ...nearby, radius: 1 }), [4, 2]);
	assert.deepEqual(ids({ ...nearby, radius: 5 }), [4, 2, 1]);
	assert.deepEqual(ids({ ...nearby, radius: 10 }), [4, 2, 1, 0]);
	assert.equal(places[0].id, 0);
});
test("area includes edges, preserves directory order and excludes invalid locations", () => {
	assert.deepEqual(
		ids({ kind: "area", south: 3, west: 101, north: 3.02, east: 102 }),
		[1, 2, 4],
	);
	assert.deepEqual(
		geographicResults(
			[{ coords: undefined }, { coords: [0, 0] }, { coords: [56, 24] }],
			null,
		),
		[],
	);
});
