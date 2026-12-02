import assert from "node:assert/strict";
import { test } from "node:test";
import {
	getIslamicDateMYT,
	getRamadhanWindowForGregorianYear,
	isCurrentGregorianYearRamadhanActive,
	toDateString,
} from "./ramadhan";

test("2027 Ramadan runs from 8 February to 8 March", () => {
	const window = getRamadhanWindowForGregorianYear(2027);
	assert.ok(window);
	assert.equal(toDateString(window.startDate), "2027-02-08");
	assert.equal(toDateString(window.endDate), "2027-03-08");
});

test("2026 Ramadan runs from 18 February to 19 March", () => {
	const window = getRamadhanWindowForGregorianYear(2026);
	assert.ok(window);
	assert.equal(toDateString(window.startDate), "2026-02-18");
	assert.equal(toDateString(window.endDate), "2026-03-19");
});

test("the Islamic date moves at Maghrib (7pm MYT)", () => {
	// 18:59 and 19:00 MYT.
	assert.equal(
		toDateString(getIslamicDateMYT(new Date("2027-02-07T10:59:00Z"))),
		"2027-02-07",
	);
	assert.equal(
		toDateString(getIslamicDateMYT(new Date("2027-02-07T11:00:00Z"))),
		"2027-02-08",
	);
});

test("Ramadhan activates at Maghrib before the first day and ends at Maghrib on the last", () => {
	assert.equal(
		isCurrentGregorianYearRamadhanActive(new Date("2027-02-07T10:59:00Z")),
		false,
	);
	assert.equal(
		isCurrentGregorianYearRamadhanActive(new Date("2027-02-07T11:00:00Z")),
		true,
	);
	assert.equal(
		isCurrentGregorianYearRamadhanActive(new Date("2027-03-08T10:59:00Z")),
		true,
	);
	assert.equal(
		isCurrentGregorianYearRamadhanActive(new Date("2027-03-08T11:00:00Z")),
		false,
	);
});
