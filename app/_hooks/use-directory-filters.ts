"use client";

import { debounce } from "lodash-es";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
	type CanonicalInstitutionCategory,
	normalizeInstitutionCategory,
} from "@/lib/institution-categories";

export type DirectoryFilterParams = {
	search?: string;
	category?: string;
	state?: string;
};

type DirectoryFilters = {
	query: string;
	categories: CanonicalInstitutionCategory[];
	state: string;
};

function parseFilters({
	search,
	category,
	state,
}: DirectoryFilterParams): DirectoryFilters {
	return {
		query: search ?? "",
		categories:
			category?.split(",").filter(Boolean).map(normalizeInstitutionCategory) ??
			[],
		state: state ?? "",
	};
}

function filterParams({ query, categories, state }: DirectoryFilters) {
	const params = new URLSearchParams();
	if (query) params.set("search", query);
	if (categories.length) params.set("category", categories.join(","));
	if (state) params.set("state", state);
	return params;
}

export function directoryRequestUrl(
	filters: DirectoryFilters,
	{ page, limit, mode }: { page: number; limit: number; mode?: "markers" },
) {
	const params = filterParams(filters);
	if (mode) params.set("mode", mode);
	params.set("page", String(page));
	params.set("limit", String(limit));
	return `/api/institutions?${params}`;
}

export function useDirectoryFilters(
	{ search, category, state }: DirectoryFilterParams,
	onFiltersChanged: () => void,
) {
	const initialFilters = useMemo(
		() => parseFilters({ search, category, state }),
		[search, category, state],
	);
	const [filters, setFilters] = useState(initialFilters);
	const [searchResetKey, setSearchResetKey] = useState(0);
	// Keep typing local to the input until a search or filter is committed.
	const draftQuery = useRef(initialFilters.query);

	const commit = useCallback(
		(next: DirectoryFilters) => {
			const params = filterParams(next).toString();
			window.history.pushState(null, "", params ? `/?${params}` : "/");
			setFilters(next);
			onFiltersChanged();
		},
		[onFiltersChanged],
	);

	const debouncedCommit = useMemo(() => debounce(commit, 500), [commit]);

	useEffect(() => {
		const restoreFilters = () => {
			if (window.location.pathname !== "/") return;
			const params = new URLSearchParams(window.location.search);
			const restored = parseFilters({
				search: params.get("search") ?? undefined,
				category: params.get("category") ?? undefined,
				state: params.get("state") ?? undefined,
			});
			debouncedCommit.cancel();
			draftQuery.current = restored.query;
			setSearchResetKey((key) => key + 1);
			setFilters(restored);
			onFiltersChanged();
		};
		window.addEventListener("popstate", restoreFilters);
		return () => {
			window.removeEventListener("popstate", restoreFilters);
			debouncedCommit.cancel();
		};
	}, [debouncedCommit, onFiltersChanged]);

	const changeSearch = useCallback(
		(query: string) => {
			draftQuery.current = query;
			debouncedCommit({ ...filters, query });
		},
		[debouncedCommit, filters],
	);

	const applyFilters = useCallback(
		(next: DirectoryFilters) => {
			debouncedCommit.cancel();
			commit(next);
		},
		[commit, debouncedCommit],
	);

	const changeState = useCallback(
		(state: string) => {
			applyFilters({ ...filters, state, query: draftQuery.current });
		},
		[applyFilters, filters],
	);

	const changeCategories = useCallback(
		(categories: CanonicalInstitutionCategory[]) => {
			applyFilters({ ...filters, categories, query: draftQuery.current });
		},
		[applyFilters, filters],
	);

	const clearFilters = useCallback(() => {
		draftQuery.current = "";
		setSearchResetKey((key) => key + 1);
		applyFilters({ query: "", categories: [], state: "" });
	}, [applyFilters]);

	const matchesInitialFilters =
		filters.query === initialFilters.query &&
		filters.state === initialFilters.state &&
		filters.categories.length === initialFilters.categories.length &&
		filters.categories.every(
			(value, index) => value === initialFilters.categories[index],
		);

	return {
		filters,
		matchesInitialFilters,
		searchResetKey,
		changeSearch,
		changeState,
		changeCategories,
		clearFilters,
	};
}
