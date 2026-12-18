import { parseFridayReminderInstitutionId } from "@/lib/features/friday-reminder/ics";
import { normalizeInstitutionCategory } from "@/lib/institution-categories";

type Addressable = { id: number; slug: string; category: string };

type SearchParam = string | string[] | undefined;

export type InstitutionRequest = {
	params: { institution: string; slug: string };
	searchParams: { from?: SearchParam; jumaat?: SearchParam };
};

/** Each lookup returns approved institutions only. */
export type InstitutionLookups<T extends Addressable> = {
	/** May be up to a day old. */
	cachedBySlug: (slug: string) => Promise<T | null>;
	currentBySlug: (slug: string) => Promise<T | null>;
	currentById: (id: number) => Promise<T | null>;
};

export type InstitutionOutcome<T> =
	| { kind: "render"; institution: T }
	| { kind: "redirect"; path: string; permanent: boolean }
	| { kind: "notFound" };

function decodeSlug(slug: string) {
	try {
		return decodeURIComponent(slug);
	} catch {
		return slug;
	}
}

/**
 * Decides what an institution address shows.
 *
 * Friday reminder links (`?jumaat=<id>`) sit in calendars for years, so they
 * are read fresh and by ID: a rename redirects to the new address, and a slug
 * since taken by another institution is never consulted. Reminder files made
 * before the ID was added carry no `jumaat` value and behave like any other
 * shared link.
 */
export async function resolveInstitutionRequest<T extends Addressable>(
	{ params, searchParams }: InstitutionRequest,
	lookups: InstitutionLookups<T>,
): Promise<InstitutionOutcome<T>> {
	if (searchParams.jumaat !== undefined) {
		const id = parseFridayReminderInstitutionId(searchParams.jumaat);
		const institution = id === null ? null : await lookups.currentById(id);
		if (!institution) return { kind: "notFound" };

		const category = normalizeInstitutionCategory(institution.category);
		if (
			params.institution !== category ||
			decodeSlug(params.slug) !== institution.slug
		) {
			return {
				kind: "redirect",
				permanent: false,
				path: `/${category}/${encodeURIComponent(institution.slug)}?jumaat=${institution.id}`,
			};
		}
		return { kind: "render", institution };
	}

	const fromSaved = searchParams.from === "simpan";
	const institution = await (fromSaved
		? lookups.currentBySlug(params.slug)
		: lookups.cachedBySlug(params.slug));
	if (!institution) return { kind: "notFound" };

	const category = normalizeInstitutionCategory(institution.category);
	if (params.institution !== category) {
		const canonicalPath = `/${category}/${encodeURIComponent(institution.slug)}`;
		return fromSaved
			? {
					kind: "redirect",
					permanent: false,
					path: `${canonicalPath}?from=simpan`,
				}
			: { kind: "redirect", permanent: true, path: canonicalPath };
	}
	return { kind: "render", institution };
}
