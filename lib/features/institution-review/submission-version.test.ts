import assert from "node:assert/strict";
import { test } from "node:test";
import {
	type SubmissionVersionRecord,
	submissionVersion,
} from "@/lib/features/institution-review/submission-version";

function fixture(
	overrides: Partial<SubmissionVersionRecord> = {},
): SubmissionVersionRecord {
	return {
		name: "Masjid Amanah",
		category: "masjid",
		state: "Selangor",
		city: "Petaling Jaya",
		address: "Jalan Amanah",
		coords: [3.1, 101.6],
		qrImage: "https://images.example.test/qr.png",
		qrContent: "000201010211",
		supportedPayment: ["duitnow"],
		socialMedia: {
			facebook: "https://facebook.com/masjidamanah",
			website: "https://masjidamanah.example",
		},
		contributorRemarks: "QR di pintu utama",
		sourceUrl: "https://facebook.com/post/1",
		...overrides,
	};
}

test("submission version is stable for the same contributor-visible fields", () => {
	const row = fixture();
	assert.equal(submissionVersion(row), submissionVersion({ ...row }));
});

test("submission version changes for every contributor-editable field", () => {
	const base = submissionVersion(fixture());
	const changes: Array<[string, Partial<SubmissionVersionRecord>]> = [
		["name", { name: "Masjid Baru" }],
		["category", { category: "surau" }],
		["state", { state: "Johor" }],
		["city", { city: "Shah Alam" }],
		["address", { address: "Jalan Baru" }],
		["coords", { coords: [3.2, 101.7] }],
		["qr image", { qrImage: "https://images.example.test/new.png" }],
		["qr content", { qrContent: "000201010212" }],
		["payments", { supportedPayment: ["duitnow", "toyyibpay"] }],
		["facebook", { socialMedia: { facebook: "https://facebook.com/new" } }],
		["instagram", { socialMedia: { instagram: "https://instagram.com/new" } }],
		["website", { socialMedia: { website: "https://new.example" } }],
		["notes", { contributorRemarks: null }],
		["source url", { sourceUrl: null }],
	];

	for (const [label, change] of changes) {
		assert.notEqual(
			submissionVersion(fixture(change)),
			base,
			`${label} must affect the version`,
		);
	}
});

test("submission version treats missing social links consistently", () => {
	assert.equal(
		submissionVersion(fixture({ socialMedia: null })),
		submissionVersion(fixture({ socialMedia: {} })),
	);
});
