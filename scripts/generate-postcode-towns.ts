#!/usr/bin/env bun
/**
 * Regenerate data/postcode-towns.json from the MCMC postcode dataset.
 *
 * Usage:
 *   bun scripts/generate-postcode-towns.ts
 *
 * The source CSV is published by the Malaysian Communications and Multimedia
 * Commission (MCMC) under CC BY 4.0. See docs/city-town-picker.md.
 */

import fs from "node:fs/promises";
import path from "node:path";
import { states } from "@/lib/institution-constants";

const CSV_URL = "https://storage.data.gov.my/dictionaries/postcodes.csv";
const OUTPUT_PATH = path.join(process.cwd(), "data/postcode-towns.json");

// CSV labels that do not already match the app's state values.
const STATE_ALIASES: Record<string, (typeof states)[number]> = {
	"wilayah persekutuan kuala lumpur": "W.P. Kuala Lumpur",
	"wilayah persekutuan labuan": "W.P. Labuan",
	"wilayah persekutuan putrajaya": "W.P. Putrajaya",
	"kuala lumpur": "W.P. Kuala Lumpur",
	labuan: "W.P. Labuan",
	putrajaya: "W.P. Putrajaya",
	penang: "Pulau Pinang",
	"pulau pinang": "Pulau Pinang",
	melaka: "Melaka",
	malacca: "Melaka",
};

function mapState(raw: string): (typeof states)[number] {
	const trimmed = raw.trim();
	const direct = states.find((state) => state === trimmed);
	if (direct) return direct;

	const mapped = STATE_ALIASES[trimmed.toLowerCase()];
	if (mapped) return mapped;

	throw new Error(`Unknown state in postcode CSV: "${raw}"`);
}

// Postcode CSV is simple comma-separated data with no quoted fields. This still
// handles quoted fields in case the upstream format changes.
function parseCsvLine(line: string): string[] {
	const fields: string[] = [];
	let current = "";
	let quoted = false;

	for (let i = 0; i < line.length; i++) {
		const char = line[i];
		if (char === '"') {
			if (quoted && line[i + 1] === '"') {
				current += '"';
				i++;
			} else {
				quoted = !quoted;
			}
		} else if (char === "," && !quoted) {
			fields.push(current);
			current = "";
		} else {
			current += char;
		}
	}

	fields.push(current);
	return fields;
}

const response = await fetch(CSV_URL);
if (!response.ok) {
	throw new Error(`Failed to download postcode CSV: ${response.status}`);
}

const [header, ...lines] = (await response.text()).trim().split(/\r?\n/);
if (header !== "state,city,postcode") {
	throw new Error(`Unexpected postcode CSV header: "${header}"`);
}

const townsByState = new Map<(typeof states)[number], Set<string>>(
	states.map((state) => [state, new Set<string>()]),
);

for (const line of lines) {
	if (!line.trim()) continue;
	const [stateRaw, cityRaw] = parseCsvLine(line);
	const state = mapState(stateRaw);
	const town = cityRaw.trim();
	if (!town) continue;
	townsByState.get(state)?.add(town);
}

const snapshot = {
	source: {
		title: "Postcode dataset",
		publisher: "Malaysian Communications and Multimedia Commission (MCMC)",
		catalogue: "https://data.gov.my/data-catalogue/poskod",
		csv: CSV_URL,
		licence: "CC BY 4.0",
	},
	generatedAt: new Date().toISOString().slice(0, 10),
	townsByState: Object.fromEntries(
		states.map((state) => [
			state,
			[...(townsByState.get(state) ?? [])].sort((a, b) =>
				a.localeCompare(b, "en"),
			),
		]),
	),
};

await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
await fs.writeFile(OUTPUT_PATH, `${JSON.stringify(snapshot, null, "\t")}\n`);

const pairCount = [...townsByState.values()].reduce(
	(total, towns) => total + towns.size,
	0,
);
console.log(`Wrote ${pairCount} state-town pairs to ${OUTPUT_PATH}`);
