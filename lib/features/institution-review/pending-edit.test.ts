import assert from "node:assert/strict";
import { test } from "node:test";
import {
	invalidateReviewEvidence,
	resolvePendingEditLocation,
} from "@/lib/features/institution-review/pending-edit";

const base = {
	name: "Masjid Amanah",
	city: "Petaling Jaya",
	state: "Selangor",
	coords: [3.1, 101.6] as [number, number],
};

test("editing unrelated fields preserves the existing pin", () => {
	assert.deepEqual(
		resolvePendingEditLocation({
			existing: base,
			submitted: { ...base },
		}),
		{ coords: base.coords, shouldGeocode: false },
	);
});

test("renaming with the old pin reruns geocoding", () => {
	assert.deepEqual(
		resolvePendingEditLocation({
			existing: base,
			submitted: { ...base, name: "Masjid Baru" },
		}),
		{ coords: null, shouldGeocode: true },
	);
});

test("moving the pin during a location change uses the new pin", () => {
	assert.deepEqual(
		resolvePendingEditLocation({
			existing: base,
			submitted: { ...base, city: "Shah Alam", coords: [3.2, 101.7] },
		}),
		{ coords: [3.2, 101.7], shouldGeocode: false },
	);
});

test("changing location without a pin clears it for geocoding", () => {
	assert.deepEqual(
		resolvePendingEditLocation({
			existing: base,
			submitted: { ...base, state: "Johor", coords: null },
		}),
		{ coords: null, shouldGeocode: true },
	);
});

test("invalidation drops evidence but keeps history and holds", () => {
	const metadata = {
		held: true,
		history: [{ at: "2026-01-01", actor: "admin", action: "hold" }],
		evidence: { version: "old", recipientInstitution: true as const },
		differentInstitutions: { version: "old", ids: [2] },
		analysis: {
			version: "old",
			state: "complete" as const,
			model: "m",
			attempts: 1,
		},
	};

	assert.deepEqual(invalidateReviewEvidence(metadata), {
		held: true,
		history: metadata.history,
		evidence: undefined,
		differentInstitutions: undefined,
		analysis: undefined,
	});
	assert.equal(invalidateReviewEvidence(null), null);
});
