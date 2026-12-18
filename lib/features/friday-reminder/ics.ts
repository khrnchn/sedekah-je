import { siteBaseUrl } from "@/lib/constants";
import { normalizeInstitutionCategory } from "@/lib/institution-categories";

export type FridayReminderTime = { hour: number; minute: number };

type FridayReminderInput = {
	name: string;
	category: string;
	slug: string;
	/** Time of day in Malaysia. Defaults to noon, ahead of Friday prayers. */
	time?: FridayReminderTime;
	now?: Date;
};

export const DEFAULT_FRIDAY_REMINDER_TIME: FridayReminderTime = {
	hour: 12,
	minute: 0,
};

const TIMEZONE = "Asia/Kuala_Lumpur";
/** Malaysia has kept UTC+8 without daylight saving since 1982. */
const MYT_OFFSET_MS = 8 * 60 * 60 * 1000;
const FRIDAY = 5;
const MAX_LINE_OCTETS = 75;

const encoder = new TextEncoder();

function pad(value: number) {
	return String(value).padStart(2, "0");
}

/** Reads a `<input type="time">` value. Returns null when it is not a time of day. */
export function parseFridayReminderTime(
	value: string,
): FridayReminderTime | null {
	const match = /^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/.exec(value);
	if (!match) return null;
	return { hour: Number(match[1]), minute: Number(match[2]) };
}

/** The public page shows the current QR, so the reminder never carries a payment payload. */
export function getFridayReminderLink({
	category,
	slug,
}: Pick<FridayReminderInput, "category" | "slug">) {
	return `${siteBaseUrl}/${normalizeInstitutionCategory(category)}/${encodeURIComponent(slug)}`;
}

export function getFridayReminderFilename(slug: string) {
	const safeSlug = slug
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");
	return safeSlug ? `sedekah-jumaat-${safeSlug}.ics` : "sedekah-jumaat.ics";
}

/** First Friday in Malaysia whose reminder time is still ahead of `now`. */
function getFirstFridayStamp(now: Date, time: FridayReminderTime) {
	// Shifting by the fixed offset lets the UTC getters read Malaysia wall-clock time.
	const malaysiaNow = new Date(now.getTime() + MYT_OFFSET_MS);
	let daysAhead = (FRIDAY - malaysiaNow.getUTCDay() + 7) % 7;
	const minutesNow =
		malaysiaNow.getUTCHours() * 60 + malaysiaNow.getUTCMinutes();
	if (daysAhead === 0 && minutesNow >= time.hour * 60 + time.minute) {
		daysAhead = 7;
	}
	const friday = new Date(
		Date.UTC(
			malaysiaNow.getUTCFullYear(),
			malaysiaNow.getUTCMonth(),
			malaysiaNow.getUTCDate() + daysAhead,
		),
	);
	return `${friday.getUTCFullYear()}${pad(friday.getUTCMonth() + 1)}${pad(friday.getUTCDate())}T${pad(time.hour)}${pad(time.minute)}00`;
}

function toUtcStamp(date: Date) {
	return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
}

/** Calendar text may carry line breaks, but no other control characters. */
function stripControlCharacters(value: string) {
	let result = "";
	for (const char of value) {
		const code = char.codePointAt(0) ?? 0;
		const isControl = code < 0x20 || (code >= 0x7f && code <= 0x9f);
		if (char === "\n" || !isControl) result += char;
	}
	return result;
}

/** Escapes an RFC 5545 TEXT value so a name cannot end or add a property. */
function escapeText(value: string) {
	return stripControlCharacters(
		value.replace(/\r\n?/g, "\n").replace(/\t/g, " "),
	)
		.replace(/\\/g, "\\\\")
		.replace(/;/g, "\\;")
		.replace(/,/g, "\\,")
		.replace(/\n/g, "\\n");
}

/** Folds a content line to 75 octets, breaking only between whole characters. */
function foldLine(line: string) {
	const parts: string[] = [];
	let current = "";
	let octets = 0;
	for (const char of line) {
		const size = encoder.encode(char).length;
		if (octets + size > MAX_LINE_OCTETS) {
			parts.push(current);
			// Continuation lines start with a space that counts towards the limit.
			current = " ";
			octets = 1;
		}
		current += char;
		octets += size;
	}
	parts.push(current);
	return parts.join("\r\n");
}

/** Builds a weekly Friday reminder that calendar apps can import and then edit. */
export function buildFridayReminderIcs({
	name,
	category,
	slug,
	time = DEFAULT_FRIDAY_REMINDER_TIME,
	now = new Date(),
}: FridayReminderInput) {
	const link = getFridayReminderLink({ category, slug });
	const summary = `Sedekah Jumaat: ${name}`;
	const description = [
		`Peringatan mingguan untuk bersedekah kepada ${name}.`,
		"",
		"Buka pautan ini untuk melihat kod QR terkini:",
		link,
		"",
		"Anda boleh menukar masa atau memadam peringatan ini dalam aplikasi kalendar anda.",
	].join("\n");

	const lines = [
		"BEGIN:VCALENDAR",
		"VERSION:2.0",
		"PRODID:-//sedekah.je//Sedekah Jumaat//MS",
		"CALSCALE:GREGORIAN",
		"BEGIN:VTIMEZONE",
		`TZID:${TIMEZONE}`,
		"BEGIN:STANDARD",
		"DTSTART:19820101T000000",
		"TZOFFSETFROM:+0800",
		"TZOFFSETTO:+0800",
		"TZNAME:+08",
		"END:STANDARD",
		"END:VTIMEZONE",
		"BEGIN:VEVENT",
		`UID:sedekah-jumaat-${encodeURIComponent(slug)}@sedekah.je`,
		`DTSTAMP:${toUtcStamp(now)}`,
		`DTSTART;TZID=${TIMEZONE}:${getFirstFridayStamp(now, time)}`,
		"DURATION:PT15M",
		"RRULE:FREQ=WEEKLY;BYDAY=FR",
		`SUMMARY:${escapeText(summary)}`,
		`DESCRIPTION:${escapeText(description)}`,
		`URL:${link}`,
		"TRANSP:TRANSPARENT",
		"BEGIN:VALARM",
		"ACTION:DISPLAY",
		`DESCRIPTION:${escapeText(summary)}`,
		"TRIGGER:PT0M",
		"END:VALARM",
		"END:VEVENT",
		"END:VCALENDAR",
	];

	return `${lines.map(foldLine).join("\r\n")}\r\n`;
}
