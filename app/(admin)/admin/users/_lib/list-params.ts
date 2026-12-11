export const USER_ROLE_FILTERS = ["all", "user", "admin"] as const;
export type UserRoleFilter = (typeof USER_ROLE_FILTERS)[number];

export const USER_SORTS = ["newest", "oldest", "contributions"] as const;
export type UserSort = (typeof USER_SORTS)[number];

export const USER_PAGE_SIZE_OPTIONS = [10, 20, 30, 40, 50] as const;

export type UserListParams = {
	q: string;
	role: UserRoleFilter;
	sort: UserSort;
	page: number;
	limit: number;
};

export const DEFAULT_USER_LIST_PARAMS: UserListParams = {
	q: "",
	role: "all",
	sort: "newest",
	page: 1,
	limit: 10,
};

function firstValue(value: string | string[] | undefined): string {
	if (Array.isArray(value)) return value[0] ?? "";
	return value ?? "";
}

export function normalizeUserListParams(searchParams: {
	[key: string]: string | string[] | undefined;
}): UserListParams {
	const q = firstValue(searchParams.q).trim();

	const roleValue = firstValue(searchParams.role);
	const role = (USER_ROLE_FILTERS as readonly string[]).includes(roleValue)
		? (roleValue as UserRoleFilter)
		: DEFAULT_USER_LIST_PARAMS.role;

	const sortValue = firstValue(searchParams.sort);
	const sort = (USER_SORTS as readonly string[]).includes(sortValue)
		? (sortValue as UserSort)
		: DEFAULT_USER_LIST_PARAMS.sort;

	const rawPage = Number.parseInt(firstValue(searchParams.page), 10);
	const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;

	const rawLimit = Number.parseInt(firstValue(searchParams.limit), 10);
	const limit = (USER_PAGE_SIZE_OPTIONS as readonly number[]).includes(rawLimit)
		? rawLimit
		: DEFAULT_USER_LIST_PARAMS.limit;

	return { q, role, sort, page, limit };
}

export function userListSearchParams(params: UserListParams): URLSearchParams {
	const search = new URLSearchParams();
	if (params.q) search.set("q", params.q);
	if (params.role !== DEFAULT_USER_LIST_PARAMS.role) {
		search.set("role", params.role);
	}
	if (params.sort !== DEFAULT_USER_LIST_PARAMS.sort) {
		search.set("sort", params.sort);
	}
	if (params.page !== DEFAULT_USER_LIST_PARAMS.page) {
		search.set("page", String(params.page));
	}
	if (params.limit !== DEFAULT_USER_LIST_PARAMS.limit) {
		search.set("limit", String(params.limit));
	}
	return search;
}

export function clampPage(
	page: number,
	total: number,
	pageSize: number,
): number {
	const pageCount = Math.max(1, Math.ceil(total / pageSize));
	if (!Number.isFinite(page) || page < 1) return 1;
	return Math.min(Math.floor(page), pageCount);
}

export function buildUserListHref(
	params: UserListParams,
	pathname = "/admin/users",
): string {
	const query = userListSearchParams(params).toString();
	return query ? `${pathname}?${query}` : pathname;
}

export function buildUserDetailHref(
	userId: string,
	params: UserListParams,
	contributionsPage = 1,
): string {
	const search = userListSearchParams(params);
	if (contributionsPage > 1) {
		search.set("contributionsPage", String(contributionsPage));
	}
	const query = search.toString();
	const base = `/admin/users/${encodeURIComponent(userId)}`;
	return query ? `${base}?${query}` : base;
}
