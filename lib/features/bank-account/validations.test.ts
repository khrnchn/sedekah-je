import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
	BANK_EVIDENCE_MAX_BYTES,
	bankAccountReviewSchema,
	bankAccountSubmissionSchema,
	normalizeAccountNumber,
} from "./validations";

const validInput = {
	institutionId: "1",
	bankId: "bank-islam",
	accountNumber: "12047010001542",
	accountHolder: "Masjid Contoh",
	evidenceUrl: "https://example.com",
};

function parse(overrides: Record<string, unknown>) {
	return bankAccountSubmissionSchema.safeParse({
		...validInput,
		...overrides,
	});
}

describe("normalizeAccountNumber", () => {
	test("removes whitespace and dashes", () => {
		assert.equal(normalizeAccountNumber("1204-7010 001542"), "12047010001542");
	});
});

describe("bankAccountSubmissionSchema", () => {
	test("keeps leading zeros as a string", () => {
		const result = parse({ accountNumber: "0012-3456 789" });

		assert.equal(result.success, true);
		assert.equal(
			result.success ? result.data.accountNumber : null,
			"00123456789",
		);
	});

	test("rejects letters and short numbers", () => {
		assert.equal(parse({ accountNumber: "12AB34" }).success, false);
		assert.equal(parse({ accountNumber: "1234" }).success, false);
	});

	test("rejects unknown and inactive banks", () => {
		assert.equal(parse({ bankId: "fake-bank" }).success, false);
		assert.equal(parse({ bankId: "kuwait-finance-house" }).success, false);
	});

	test("requires some evidence, reported on the URL field", () => {
		const result = bankAccountSubmissionSchema.safeParse({
			...validInput,
			evidenceUrl: "",
		});

		assert.equal(result.success, false);
		assert.deepEqual(
			result.success ? [] : result.error.issues.map((issue) => issue.path),
			[["evidenceUrl"]],
		);
	});

	test("accepts an image as the only evidence", () => {
		const result = parse({
			evidenceUrl: "",
			evidenceImage: new File([new Uint8Array(10)], "a.png", {
				type: "image/png",
			}),
		});

		assert.equal(result.success, true);
	});

	test("rejects non-image files and files over the size limit", () => {
		assert.equal(
			parse({
				evidenceImage: new File(["x"], "a.txt", { type: "text/plain" }),
			}).success,
			false,
		);
		assert.equal(
			parse({
				evidenceImage: new File(
					[new Uint8Array(BANK_EVIDENCE_MAX_BYTES + 1)],
					"a.png",
					{ type: "image/png" },
				),
			}).success,
			false,
		);
	});

	test("turns a blank purpose into undefined", () => {
		const result = parse({ purpose: "  " });

		assert.equal(result.success, true);
		assert.equal(result.success ? result.data.purpose : null, undefined);
	});
});

describe("bankAccountReviewSchema", () => {
	test("allows admins to review an inactive bank", () => {
		const result = bankAccountReviewSchema.safeParse({
			id: "5",
			bankId: "kuwait-finance-house",
			accountNumber: "12047010001542",
			accountHolder: "Masjid Contoh",
		});

		assert.equal(result.success, true);
	});
});
