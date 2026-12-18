import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
	type InstitutionLookups,
	resolveInstitutionRequest,
} from "./resolve-institution";

type Record = {
	id: number;
	slug: string;
	category: string;
	status: "approved" | "rejected";
	qrContent: string | null;
};

/**
 * A stand-in directory: `current*` reads the rows as they are now, while
 * `cachedBySlug` keeps answering from the snapshot taken when it was created.
 */
function directory(rows: Record[]) {
	const snapshot = rows.map((row) => ({ ...row }));
	const calls: string[] = [];
	const visible = (row: Record | undefined) =>
		row?.status === "approved" ? row : null;
	const lookups: InstitutionLookups<Record> = {
		cachedBySlug: async (slug) => {
			calls.push(`cachedBySlug:${slug}`);
			return visible(snapshot.find((row) => row.slug === slug));
		},
		currentBySlug: async (slug) => {
			calls.push(`currentBySlug:${slug}`);
			return visible(rows.find((row) => row.slug === slug));
		},
		currentById: async (id) => {
			calls.push(`currentById:${id}`);
			return visible(rows.find((row) => row.id === id));
		},
	};
	return { rows, lookups, calls };
}

const masjid: Record = {
	id: 42,
	slug: "masjid-negara",
	category: "masjid",
	status: "approved",
	qrContent: "payment-payload",
};

function request(
	path: { institution: string; slug: string },
	searchParams: { from?: string | string[]; jumaat?: string | string[] } = {},
) {
	return { params: path, searchParams };
}

describe("Friday reminder links", () => {
	test("read the institution by ID, fresh, without touching the slug or the cache", async () => {
		const { lookups, calls } = directory([{ ...masjid }]);

		const outcome = await resolveInstitutionRequest(
			request(
				{ institution: "masjid", slug: "masjid-negara" },
				{ jumaat: "42" },
			),
			lookups,
		);

		assert.equal(outcome.kind, "render");
		assert.deepEqual(calls, ["currentById:42"]);
	});

	test("show withdrawn payment details as withdrawn even while the cached page still has them", async () => {
		const { rows, lookups } = directory([{ ...masjid }]);
		const [row] = rows;
		assert.ok(row);
		row.qrContent = null;

		const reminder = await resolveInstitutionRequest(
			request(
				{ institution: "masjid", slug: "masjid-negara" },
				{ jumaat: "42" },
			),
			lookups,
		);
		const cachedPage = await resolveInstitutionRequest(
			request({ institution: "masjid", slug: "masjid-negara" }),
			lookups,
		);

		assert.equal(reminder.kind, "render");
		assert.equal(
			reminder.kind === "render" && reminder.institution.qrContent,
			null,
		);
		// The ordinary cached page is what the reminder must not rely on.
		assert.equal(
			cachedPage.kind === "render" && cachedPage.institution.qrContent,
			"payment-payload",
		);
	});

	test("stop working once the institution is no longer approved", async () => {
		const { rows, lookups } = directory([{ ...masjid }]);
		const [row] = rows;
		assert.ok(row);
		row.status = "rejected";

		const outcome = await resolveInstitutionRequest(
			request(
				{ institution: "masjid", slug: "masjid-negara" },
				{ jumaat: "42" },
			),
			lookups,
		);

		assert.deepEqual(outcome, { kind: "notFound" });
	});

	test("follow a renamed institution to its new address", async () => {
		const { lookups } = directory([
			{ ...masjid, slug: "masjid-negara-malaysia" },
		]);

		const outcome = await resolveInstitutionRequest(
			request(
				{ institution: "masjid", slug: "masjid-negara" },
				{ jumaat: "42" },
			),
			lookups,
		);

		assert.deepEqual(outcome, {
			kind: "redirect",
			permanent: false,
			path: "/masjid/masjid-negara-malaysia?jumaat=42",
		});
	});

	test("never show another institution that took over the original slug", async () => {
		const { lookups, calls } = directory([
			{ ...masjid, slug: "masjid-negara-malaysia" },
			{ ...masjid, id: 77, slug: "masjid-negara", qrContent: "someone-else" },
		]);

		const outcome = await resolveInstitutionRequest(
			request(
				{ institution: "masjid", slug: "masjid-negara" },
				{ jumaat: "42" },
			),
			lookups,
		);

		assert.equal(outcome.kind, "redirect");
		assert.equal(
			outcome.kind === "redirect" && outcome.path,
			"/masjid/masjid-negara-malaysia?jumaat=42",
		);
		assert.deepEqual(calls, ["currentById:42"]);
	});

	test("do not fall back to the reused slug when the bound institution is gone", async () => {
		const { lookups, calls } = directory([
			{ ...masjid, status: "rejected", slug: "masjid-negara-lama" },
			{ ...masjid, id: 77, slug: "masjid-negara", qrContent: "someone-else" },
		]);

		const outcome = await resolveInstitutionRequest(
			request(
				{ institution: "masjid", slug: "masjid-negara" },
				{ jumaat: "42" },
			),
			lookups,
		);

		assert.deepEqual(outcome, { kind: "notFound" });
		assert.deepEqual(calls, ["currentById:42"]);
	});

	test("follow a category change", async () => {
		const { lookups } = directory([{ ...masjid, category: "surau" }]);

		const outcome = await resolveInstitutionRequest(
			request(
				{ institution: "masjid", slug: "masjid-negara" },
				{ jumaat: "42" },
			),
			lookups,
		);

		assert.deepEqual(outcome, {
			kind: "redirect",
			permanent: false,
			path: "/surau/masjid-negara?jumaat=42",
		});
	});

	test("reject a malformed ID instead of guessing from the slug", async () => {
		for (const jumaat of [
			"",
			"abc",
			"42abc",
			"0",
			"-1",
			"1.5",
			"4294967296",
			["42", "77"],
		]) {
			const { lookups, calls } = directory([{ ...masjid }]);

			const outcome = await resolveInstitutionRequest(
				request({ institution: "masjid", slug: "masjid-negara" }, { jumaat }),
				lookups,
			);

			assert.deepEqual(outcome, { kind: "notFound" }, JSON.stringify(jumaat));
			assert.deepEqual(calls, [], JSON.stringify(jumaat));
		}
	});
});

describe("links without an institution ID", () => {
	test("calendar files made before the ID binding still resolve by slug through the cached page", async () => {
		const { lookups, calls } = directory([{ ...masjid }]);

		const outcome = await resolveInstitutionRequest(
			request({ institution: "masjid", slug: "masjid-negara" }),
			lookups,
		);

		assert.equal(outcome.kind, "render");
		assert.deepEqual(calls, ["cachedBySlug:masjid-negara"]);
	});

	test("saved links keep their fresh slug read", async () => {
		const { lookups, calls } = directory([{ ...masjid }]);

		const outcome = await resolveInstitutionRequest(
			request(
				{ institution: "masjid", slug: "masjid-negara" },
				{ from: "simpan" },
			),
			lookups,
		);

		assert.equal(outcome.kind, "render");
		assert.deepEqual(calls, ["currentBySlug:masjid-negara"]);
	});

	test("saved links under an old category redirect without becoming permanent", async () => {
		const { lookups } = directory([{ ...masjid }]);

		const outcome = await resolveInstitutionRequest(
			request(
				{ institution: "mosque", slug: "masjid-negara" },
				{ from: "simpan" },
			),
			lookups,
		);

		assert.deepEqual(outcome, {
			kind: "redirect",
			permanent: false,
			path: "/masjid/masjid-negara?from=simpan",
		});
	});

	test("ordinary links under an old category redirect permanently", async () => {
		const { lookups } = directory([{ ...masjid }]);

		const outcome = await resolveInstitutionRequest(
			request({ institution: "mosque", slug: "masjid-negara" }),
			lookups,
		);

		assert.deepEqual(outcome, {
			kind: "redirect",
			permanent: true,
			path: "/masjid/masjid-negara",
		});
	});

	test("unknown slugs are not found", async () => {
		const { lookups } = directory([{ ...masjid }]);

		const outcome = await resolveInstitutionRequest(
			request({ institution: "masjid", slug: "tiada" }),
			lookups,
		);

		assert.deepEqual(outcome, { kind: "notFound" });
	});
});
