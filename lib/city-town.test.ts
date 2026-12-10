import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { findCanonicalTown, getTownsForState } from "@/lib/city-town";
import { states } from "@/lib/institution-constants";

describe("city-town snapshot", () => {
	test("has towns for every state", () => {
		for (const state of states) {
			assert.ok(getTownsForState(state).length > 0);
		}
	});

	test("matches snapshot names case-insensitively within a state", () => {
		assert.equal(findCanonicalTown("Selangor", "shah alam"), "Shah Alam");
		assert.equal(findCanonicalTown("Johor", "  batu pahat "), "Batu Pahat");
	});

	test("does not match a town from another state", () => {
		assert.equal(findCanonicalTown("Selangor", "Batu Pahat"), null);
	});

	test("uses reviewed aliases", () => {
		assert.equal(findCanonicalTown("Selangor", "Bangi"), "Bandar Baru Bangi");
		assert.equal(
			findCanonicalTown("Pulau Pinang", "Georgetown"),
			"George Town",
		);
	});

	test("offers reviewed additions", () => {
		assert.ok(getTownsForState("Negeri Sembilan").includes("Senawang"));
		assert.ok(getTownsForState("Pulau Pinang").includes("Batu Kawan"));
		assert.equal(
			findCanonicalTown("Pulau Pinang", "george town"),
			"George Town",
		);
		assert.equal(findCanonicalTown("Negeri Sembilan", "senawang"), "Senawang");
	});

	test("leaves unmatched names alone", () => {
		assert.equal(findCanonicalTown("Selangor", "Taman Reka Baru"), null);
	});
});
