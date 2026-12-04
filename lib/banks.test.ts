import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { describe, test } from "node:test";
import { banks, commonMosqueBankIds, getBank, selectableBanks } from "./banks";

describe("bank catalogue", () => {
	test("has 48 banks with unique ids", () => {
		assert.equal(banks.length, 48);
		assert.equal(new Set(banks.map((bank) => bank.id)).size, 48);
	});

	test("looks up banks by id", () => {
		assert.equal(getBank("bsn")?.name, "Bank Simpanan Nasional (BSN)");
		assert.equal(getBank("nope"), undefined);
	});

	test("puts common mosque banks first in order", () => {
		assert.deepEqual(
			selectableBanks.slice(0, 7).map((bank) => bank.id),
			[...commonMosqueBankIds],
		);
	});

	test("excludes inactive banks", () => {
		assert.equal(
			selectableBanks.every((bank) => bank.active),
			true,
		);
		assert.equal(
			selectableBanks.some((bank) => bank.id === "kuwait-finance-house"),
			false,
		);
		assert.equal(
			selectableBanks.some((bank) => bank.id === "smbc"),
			false,
		);
	});

	test("every bank logo exists in public/banks", () => {
		const missing = banks.flatMap((bank) =>
			"logo" in bank &&
			!existsSync(new URL(`../public${bank.logo}`, import.meta.url))
				? [bank.id]
				: [],
		);

		assert.deepEqual(missing, []);
		assert.equal(getBank("maybank-islamic")?.logo, "/banks/maybank.svg");
	});

	test("sorts the remaining banks by name", () => {
		const remaining = selectableBanks.slice(7).map((bank) => bank.name);
		const sorted = [...remaining].sort((a, b) => a.localeCompare(b));

		assert.deepEqual(remaining, sorted);
	});
});
