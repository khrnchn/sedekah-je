import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
	buildFridayReminderIcs,
	DEFAULT_FRIDAY_REMINDER_TIME,
	getFridayReminderFilename,
	getFridayReminderLink,
	parseFridayReminderTime,
} from "./ics";

const masjidNegara = {
	id: 42,
	name: "Masjid Negara",
	category: "masjid",
	slug: "masjid-negara",
};

/** Wednesday 16 December 2026, 10:00 in Malaysia. */
const wednesday = new Date("2026-12-16T02:00:00Z");

/** Reverses RFC 5545 line folding so properties can be read whole. */
function unfold(ics: string) {
	return ics.replace(/\r\n[ \t]/g, "");
}

function property(ics: string, name: string) {
	const lines = unfold(ics).split("\r\n");
	// Skip the time zone definition, which has a DTSTART of its own.
	const line = lines
		.slice(lines.indexOf("BEGIN:VEVENT"))
		.find(
			(entry) => entry.startsWith(`${name}:`) || entry.startsWith(`${name};`),
		);
	assert.ok(line, `missing ${name}`);
	return line;
}

function unescapeText(value: string) {
	return value.replace(/\\([\\;,nN])/g, (_, char: string) =>
		char === "n" || char === "N" ? "\n" : char,
	);
}

describe("buildFridayReminderIcs", () => {
	test("repeats every Friday without an end date", () => {
		const ics = buildFridayReminderIcs({ ...masjidNegara, now: wednesday });

		assert.equal(property(ics, "RRULE"), "RRULE:FREQ=WEEKLY;BYDAY=FR");
	});

	test("starts on the coming Friday at noon Malaysia time by default", () => {
		const ics = buildFridayReminderIcs({ ...masjidNegara, now: wednesday });

		assert.deepEqual(DEFAULT_FRIDAY_REMINDER_TIME, { hour: 12, minute: 0 });
		assert.equal(
			property(ics, "DTSTART"),
			"DTSTART;TZID=Asia/Kuala_Lumpur:20261218T120000",
		);
		assert.equal(property(ics, "DURATION"), "DURATION:PT15M");
	});

	test("defines the Malaysia time zone it refers to", () => {
		const ics = unfold(
			buildFridayReminderIcs({ ...masjidNegara, now: wednesday }),
		);

		assert.match(
			ics,
			/BEGIN:VTIMEZONE\r\nTZID:Asia\/Kuala_Lumpur\r\n[\s\S]*TZOFFSETFROM:\+0800\r\nTZOFFSETTO:\+0800\r\n[\s\S]*END:VTIMEZONE\r\n/,
		);
	});

	test("uses the same Friday while the reminder time is still ahead", () => {
		// Friday 18 December 2026, 11:59 in Malaysia.
		const ics = buildFridayReminderIcs({
			...masjidNegara,
			now: new Date("2026-12-18T03:59:00Z"),
		});

		assert.match(property(ics, "DTSTART"), /:20261218T120000$/);
	});

	test("moves to the following Friday once the reminder time has arrived", () => {
		// Friday 18 December 2026, 12:00 in Malaysia.
		const ics = buildFridayReminderIcs({
			...masjidNegara,
			now: new Date("2026-12-18T04:00:00Z"),
		});

		assert.match(property(ics, "DTSTART"), /:20261225T120000$/);
	});

	test("treats early Friday in Malaysia as Friday although it is Thursday in UTC", () => {
		// Friday 18 December 2026, 00:30 in Malaysia is Thursday 16:30 UTC.
		const ics = buildFridayReminderIcs({
			...masjidNegara,
			now: new Date("2026-12-17T16:30:00Z"),
		});

		assert.match(property(ics, "DTSTART"), /:20261218T120000$/);
	});

	test("treats late Friday in UTC as Saturday in Malaysia", () => {
		// Saturday 19 December 2026, 01:00 in Malaysia is Friday 17:00 UTC.
		const ics = buildFridayReminderIcs({
			...masjidNegara,
			now: new Date("2026-12-18T17:00:00Z"),
		});

		assert.match(property(ics, "DTSTART"), /:20261225T120000$/);
	});

	test("rolls the first Friday over month and year ends", () => {
		// Saturday 26 December 2026 in Malaysia; the next Friday is 1 January 2027.
		const ics = buildFridayReminderIcs({
			...masjidNegara,
			now: new Date("2026-12-26T02:00:00Z"),
		});

		assert.match(property(ics, "DTSTART"), /:20270101T120000$/);
	});

	test("keeps a chosen early-morning time on Friday in Malaysia", () => {
		const ics = buildFridayReminderIcs({
			...masjidNegara,
			now: wednesday,
			time: { hour: 6, minute: 5 },
		});

		assert.equal(
			property(ics, "DTSTART"),
			"DTSTART;TZID=Asia/Kuala_Lumpur:20261218T060500",
		);
		assert.equal(property(ics, "RRULE"), "RRULE:FREQ=WEEKLY;BYDAY=FR");
	});

	test("stamps the file with the creation time in UTC", () => {
		const ics = buildFridayReminderIcs({ ...masjidNegara, now: wednesday });

		assert.equal(property(ics, "DTSTAMP"), "DTSTAMP:20261216T020000Z");
	});

	test("identifies the event by the permanent institution ID, not the slug", () => {
		const first = buildFridayReminderIcs({ ...masjidNegara, now: wednesday });
		const renamed = buildFridayReminderIcs({
			...masjidNegara,
			name: "Masjid Negara Malaysia",
			slug: "masjid-negara-malaysia",
			now: new Date("2027-03-01T02:00:00Z"),
			time: { hour: 9, minute: 0 },
		});
		const slugReusedByAnother = buildFridayReminderIcs({
			...masjidNegara,
			id: 77,
			now: wednesday,
		});

		assert.equal(property(first, "UID"), "UID:sedekah-jumaat-42@sedekah.je");
		assert.equal(property(renamed, "UID"), property(first, "UID"));
		assert.notEqual(
			property(slugReusedByAnother, "UID"),
			property(first, "UID"),
		);
	});

	test("alerts at the reminder time", () => {
		const ics = unfold(
			buildFridayReminderIcs({ ...masjidNegara, now: wednesday }),
		);

		assert.match(
			ics,
			/BEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:[^\r\n]+\r\nTRIGGER:PT0M\r\nEND:VALARM\r\n/,
		);
	});

	test("links to the canonical institution page", () => {
		const ics = buildFridayReminderIcs({ ...masjidNegara, now: wednesday });

		assert.equal(
			property(ics, "URL"),
			"URL:https://sedekah.je/masjid/masjid-negara?jumaat=42",
		);
		assert.ok(
			unescapeText(property(ics, "DESCRIPTION")).includes(
				"https://sedekah.je/masjid/masjid-negara?jumaat=42",
			),
		);
	});

	test("refuses to build a reminder that is not bound to an institution ID", () => {
		for (const id of [0, -1, 1.5, Number.NaN, 2 ** 31]) {
			assert.throws(
				() => buildFridayReminderIcs({ ...masjidNegara, id, now: wednesday }),
				RangeError,
				String(id),
			);
		}
	});

	test("normalises the category and encodes the slug in the link", () => {
		assert.equal(
			getFridayReminderLink({
				id: 7,
				category: "mosque",
				slug: "masjid negara/2",
			}),
			"https://sedekah.je/masjid/masjid%20negara%2F2?jumaat=7",
		);
		assert.equal(
			getFridayReminderLink({ id: 8, category: "tidak-wujud", slug: "abc" }),
			"https://sedekah.je/lain-lain/abc?jumaat=8",
		);
	});

	test("escapes text that would otherwise break calendar properties", () => {
		const name =
			"Surau Al-Ikhlas; Blok A, Tingkat 2 \\ Seksyen 7\r\nBEGIN:VEVENT";
		const ics = buildFridayReminderIcs({
			...masjidNegara,
			name,
			now: wednesday,
		});
		const summary = property(ics, "SUMMARY");

		assert.equal(
			summary,
			"SUMMARY:Sedekah Jumaat: Surau Al-Ikhlas\\; Blok A\\, Tingkat 2 \\\\ Seksyen 7\\nBEGIN:VEVENT",
		);
		assert.equal(
			unfold(ics)
				.split("\r\n")
				.filter((line) => line === "BEGIN:VEVENT").length,
			1,
		);
	});

	test("drops control characters from names", () => {
		const ics = buildFridayReminderIcs({
			...masjidNegara,
			name: "Masjid\u0000 \u0007Negara\u007f\ttimur",
			now: wednesday,
		});

		assert.equal(
			property(ics, "SUMMARY"),
			"SUMMARY:Sedekah Jumaat: Masjid Negara timur",
		);
	});

	test("ends every line with CRLF and never leaves a bare line break", () => {
		const ics = buildFridayReminderIcs({
			...masjidNegara,
			name: "Masjid\nNegara\rTimur",
			now: wednesday,
		});

		assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
		assert.equal(ics.replace(/\r\n/g, "").search(/[\r\n]/), -1);
	});

	test("folds long lines to 75 octets without splitting characters", () => {
		const name = `مسجد السلطان صلاح الدين عبد العزيز شاه 🕌 ${"清真寺".repeat(20)} ${"Masjid Jamek ".repeat(12)}`;
		const ics = buildFridayReminderIcs({
			...masjidNegara,
			name,
			now: wednesday,
		});
		const encoder = new TextEncoder();
		const lines = ics.split("\r\n");

		assert.ok(lines.length > 0);
		for (const line of lines) {
			assert.ok(
				encoder.encode(line).length <= 75,
				`line is ${encoder.encode(line).length} octets: ${line}`,
			);
			assert.ok(!line.includes("\ufffd"));
			// A lone surrogate means an emoji was cut in half.
			assert.ok(line.isWellFormed(), `split surrogate pair in: ${line}`);
		}
		assert.equal(
			unescapeText(property(ics, "SUMMARY")),
			`SUMMARY:Sedekah Jumaat: ${name}`,
		);
	});

	test("contains nothing but the name and link of the institution", () => {
		const ics = unfold(
			buildFridayReminderIcs({ ...masjidNegara, now: wednesday }),
		);

		assert.ok(!/ATTACH|ORGANIZER|ATTENDEE|METHOD/.test(ics));
		assert.equal(
			ics
				.match(/https?:\/\/[^\s\\]+/g)
				?.every(
					(url) => url === "https://sedekah.je/masjid/masjid-negara?jumaat=42",
				),
			true,
		);
	});
});

describe("parseFridayReminderTime", () => {
	test("reads a 24-hour time from a time input", () => {
		assert.deepEqual(parseFridayReminderTime("07:45"), { hour: 7, minute: 45 });
		assert.deepEqual(parseFridayReminderTime("23:59"), {
			hour: 23,
			minute: 59,
		});
		assert.deepEqual(parseFridayReminderTime("00:00:00"), {
			hour: 0,
			minute: 0,
		});
	});

	test("rejects values that are not a time of day", () => {
		for (const value of ["", "24:00", "12:60", "7:5", "noon", "12:00pm"]) {
			assert.equal(parseFridayReminderTime(value), null, value);
		}
	});
});

describe("getFridayReminderFilename", () => {
	test("names the file after the institution", () => {
		assert.equal(
			getFridayReminderFilename("masjid-negara"),
			"sedekah-jumaat-masjid-negara.ics",
		);
	});

	test("keeps unsafe slug characters out of the filename", () => {
		assert.equal(
			getFridayReminderFilename("../Masjid Negara/2"),
			"sedekah-jumaat-masjid-negara-2.ics",
		);
		assert.equal(getFridayReminderFilename("///"), "sedekah-jumaat.ics");
	});
});
