import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { qrReportNoteMaxLength, qrReportSchema } from "./validations";

describe("qrReportSchema", () => {
	test("accepts a known reason and trims the note", () => {
		const parsed = qrReportSchema.parse({
			institutionId: 12,
			reason: "qr_tidak_sah",
			note: "  QR rosak  ",
		});

		assert.equal(parsed.note, "QR rosak");
	});

	test("rejects a reason outside the shared list", () => {
		const result = qrReportSchema.safeParse({
			institutionId: 12,
			reason: "spam",
		});

		assert.equal(result.success, false);
	});

	test("rejects a note longer than the limit", () => {
		const result = qrReportSchema.safeParse({
			institutionId: 12,
			reason: "lain_lain",
			note: "x".repeat(qrReportNoteMaxLength + 1),
		});

		assert.equal(result.success, false);
	});

	test("rejects a non-positive institution id", () => {
		const result = qrReportSchema.safeParse({
			institutionId: 0,
			reason: "qr_blur",
		});

		assert.equal(result.success, false);
	});

	test("accepts a bank account report", () => {
		const result = qrReportSchema.safeParse({
			institutionId: 1,
			reason: "akaun_bank_salah",
			bankAccountId: 3,
		});

		assert.equal(result.success, true);
	});

	test("rejects a non-positive bank account id", () => {
		const result = qrReportSchema.safeParse({
			institutionId: 1,
			reason: "akaun_bank_salah",
			bankAccountId: 0,
		});

		assert.equal(result.success, false);
	});
});
