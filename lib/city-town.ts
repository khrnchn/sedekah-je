import postcodeSnapshot from "@/data/postcode-towns.json";

const townsByState = postcodeSnapshot.townsByState as Record<string, string[]>;

// Reviewed local names that are worth offering even though the MCMC snapshot
// does not list them for the state.
const TOWN_ADDITIONS: Record<string, string[]> = {
	"Negeri Sembilan": ["Senawang"],
	"Pulau Pinang": ["Batu Kawan"],
};

// Reviewed spellings and short forms that map to a town in the snapshot.
const TOWN_ALIASES: Record<string, Record<string, string>> = {
	Johor: {
		"johor baharu": "Johor Bahru",
		"johor bharu": "Johor Bahru",
	},
	"Negeri Sembilan": {
		"seremban 2": "Seremban",
	},
	Perak: {
		"seri iskandar": "Bandar Seri Iskandar",
	},
	"Pulau Pinang": {
		"george town": "Pulau Pinang",
		georgetown: "Pulau Pinang",
	},
	Selangor: {
		bangi: "Bandar Baru Bangi",
		"puncak alam": "Bandar Puncak Alam",
	},
	"W.P. Kuala Lumpur": {
		"w.p. kuala lumpur": "Kuala Lumpur",
		"wp kuala lumpur": "Kuala Lumpur",
	},
};

const townsCache = new Map<string, string[]>();

function normalizeTownKey(value: string) {
	return value.trim().replace(/\s+/g, " ").toLocaleLowerCase("en");
}

export function getTownsForState(
	state: string | null | undefined,
): readonly string[] {
	if (!state) return [];
	const cached = townsCache.get(state);
	if (cached) return cached;

	const towns = [
		...new Set([
			...(townsByState[state] ?? []),
			...(TOWN_ADDITIONS[state] ?? []),
		]),
	].sort((a, b) => a.localeCompare(b, "en"));

	townsCache.set(state, towns);
	return towns;
}

/**
 * Returns the snapshot's spelling when `town` is a clear match within `state`.
 * Unmatched names are left alone so callers can keep them as custom values.
 */
export function findCanonicalTown(
	state: string | null | undefined,
	town: string | null | undefined,
): string | null {
	if (!state || !town?.trim()) return null;

	const key = normalizeTownKey(town);
	const alias = TOWN_ALIASES[state]?.[key];
	if (alias) return alias;

	return (
		getTownsForState(state).find((item) => normalizeTownKey(item) === key) ??
		null
	);
}
