import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
	MAX_SAVED_INSTITUTIONS,
	parseSavedInstitutions,
	type SavedInstitution,
	type SavedInstitutionInput,
	toggleSavedInstitution,
} from "./store";

const masjidNegara: SavedInstitutionInput = {
	slug: "masjid-negara",
	name: "Masjid Negara",
	category: "masjid",
	city: "Kuala Lumpur",
	state: "W.P. Kuala Lumpur",
	qrContent: "0002020102112642",
	qrImage: null,
	supportedPayment: ["duitnow"],
};

function saved(slug: string, savedAt: number): SavedInstitution {
	return { ...masjidNegara, slug, savedAt };
}

describe("parseSavedInstitutions", () => {
	test("returns an empty list for missing or corrupt storage", () => {
		assert.deepEqual(parseSavedInstitutions(null), []);
		assert.deepEqual(parseSavedInstitutions("not json"), []);
		assert.deepEqual(parseSavedInstitutions('{"slug":"x"}'), []);
	});

	test("drops malformed entries instead of the whole list", () => {
		const raw = JSON.stringify([
			saved("masjid-a", 1),
			{ slug: "broken" },
			{ ...saved("masjid-b", 2), savedAt: "yesterday" },
		]);

		assert.deepEqual(
			parseSavedInstitutions(raw).map((item) => item.slug),
			["masjid-a"],
		);
	});

	test("keeps bookmarks saved before institution IDs were stored", () => {
		const [legacy] = parseSavedInstitutions(
			JSON.stringify([saved("masjid-a", 1)]),
		);

		assert.equal(legacy?.slug, "masjid-a");
		assert.equal(legacy?.id, undefined);
	});

	test("drops entries whose institution ID is not a positive integer", () => {
		const raw = JSON.stringify([
			{ ...saved("masjid-a", 1), id: "42" },
			{ ...saved("masjid-b", 2), id: 0 },
			{ ...saved("masjid-c", 3), id: 1.5 },
			{ ...saved("masjid-d", 4), id: 9 },
		]);

		assert.deepEqual(
			parseSavedInstitutions(raw).map((item) => item.slug),
			["masjid-d"],
		);
	});

	test("keeps the first entry when a slug repeats", () => {
		const raw = JSON.stringify([saved("masjid-a", 1), saved("masjid-a", 2)]);

		const parsed = parseSavedInstitutions(raw);

		assert.equal(parsed.length, 1);
		assert.equal(parsed[0]?.savedAt, 1);
	});

	test("caps the list at the storage limit", () => {
		const raw = JSON.stringify(
			Array.from({ length: MAX_SAVED_INSTITUTIONS + 5 }, (_, index) =>
				saved(`masjid-${index}`, index),
			),
		);

		assert.equal(parseSavedInstitutions(raw).length, MAX_SAVED_INSTITUTIONS);
	});
});

describe("toggleSavedInstitution", () => {
	test("adds a new institution to the front", () => {
		const next = toggleSavedInstitution(
			[saved("masjid-a", 1)],
			masjidNegara,
			42,
		);

		assert.deepEqual(
			next.map((item) => item.slug),
			["masjid-negara", "masjid-a"],
		);
		assert.equal(next[0]?.savedAt, 42);
	});

	test("new bookmarks keep no payment code or image", () => {
		const [bookmark] = toggleSavedInstitution(
			[],
			{ ...masjidNegara, qrImage: "/fixture-qr.png" },
			42,
		);

		assert.equal(bookmark?.slug, masjidNegara.slug);
		assert.equal(bookmark?.qrContent, null);
		assert.equal(bookmark?.qrImage, null);
		assert.equal(bookmark?.supportedPayment, null);
		assert.deepEqual(parseSavedInstitutions(JSON.stringify([bookmark])), [
			bookmark,
		]);
	});

	test("keeps the permanent institution ID for Friday reminders", () => {
		const [bookmark] = toggleSavedInstitution(
			[],
			{ ...masjidNegara, id: 42 },
			42,
		);

		assert.equal(bookmark?.id, 42);
		assert.deepEqual(parseSavedInstitutions(JSON.stringify([bookmark])), [
			bookmark,
		]);
	});

	test("removes an institution that is already saved", () => {
		const next = toggleSavedInstitution(
			[saved("masjid-a", 1), saved("masjid-negara", 2)],
			masjidNegara,
		);

		assert.deepEqual(
			next.map((item) => item.slug),
			["masjid-a"],
		);
	});

	test("drops the oldest entry when the list is full", () => {
		const full = Array.from({ length: MAX_SAVED_INSTITUTIONS }, (_, index) =>
			saved(`masjid-${index}`, index),
		);

		const next = toggleSavedInstitution(full, masjidNegara, 99);

		assert.equal(next.length, MAX_SAVED_INSTITUTIONS);
		assert.equal(next[0]?.slug, "masjid-negara");
		assert.equal(next.at(-1)?.slug, `masjid-${MAX_SAVED_INSTITUTIONS - 2}`);
	});
});
