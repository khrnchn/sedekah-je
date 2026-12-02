import assert from "node:assert/strict";
import { test } from "node:test";
import type { MissingQrMosque } from "@/app/ramadhan/_lib/missing-qr";
import {
	isInsideSelangorBounds,
	selectNearestMissingMosques,
} from "@/app/ramadhan/_lib/missing-qr";
import { districtAt } from "@/lib/features/quest/districts";

const mosque = (
	id: number,
	name: string,
	coords: [number, number] | null,
	status: MissingQrMosque["status"] = "missing",
): MissingQrMosque => ({
	id,
	name,
	district: "Petaling",
	districtSlug: "petaling",
	coords,
	status,
});

test("Selangor bounds include Shah Alam and exclude Penang", () => {
	assert.equal(isInsideSelangorBounds(3.0738, 101.5183), true);
	assert.equal(isInsideSelangorBounds(3.0449, 101.4455), true);
	assert.equal(isInsideSelangorBounds(5.4141, 100.3288), false);
});

test("Selangor district polygons keep Kuala Lumpur and Putrajaya out", () => {
	assert.equal(districtAt(3.0738, 101.5183), "petaling");
	// KLCC and Putrajaya are inside the broad bounding box.
	assert.equal(districtAt(3.1579, 101.7116), null);
	assert.equal(districtAt(2.9264, 101.6964), null);
});

test("nearest missing selection skips unmapped and has-QR mosques, then limits to three", () => {
	const mosques = [
		mosque(1, "Far", [3, 101.04]),
		mosque(2, "Second", [3, 101.02], "in_review"),
		mosque(3, "Unmapped", null),
		mosque(4, "Already has QR", [3, 101.001], "has_qr"),
		mosque(5, "Third", [3, 101.03]),
		mosque(6, "Nearest", [3, 101.01]),
	];

	assert.deepEqual(
		selectNearestMissingMosques(mosques, [3, 101]).map((m) => m.id),
		[6, 2, 5],
	);
});
