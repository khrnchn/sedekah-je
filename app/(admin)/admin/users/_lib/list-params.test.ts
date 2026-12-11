import assert from "node:assert/strict";
import { test } from "node:test";
import {
	buildUserDetailHref,
	buildUserListHref,
	clampPage,
	DEFAULT_USER_LIST_PARAMS,
	normalizeUserListParams,
} from "@/app/(admin)/admin/users/_lib/list-params";

test("defaults to the newest joined directory", () => {
	assert.deepEqual(normalizeUserListParams({}), DEFAULT_USER_LIST_PARAMS);
});

test("normalizes search, role, sort, page, and limit", () => {
	assert.deepEqual(
		normalizeUserListParams({
			q: "  ali@example.com ",
			role: "admin",
			sort: "contributions",
			page: "3",
			limit: "20",
		}),
		{
			q: "ali@example.com",
			role: "admin",
			sort: "contributions",
			page: 3,
			limit: 20,
		},
	);
});

test("falls back for invalid role, sort, page, and limit", () => {
	assert.deepEqual(
		normalizeUserListParams({
			role: "owner",
			sort: "random",
			page: "-2",
			limit: "25",
		}),
		DEFAULT_USER_LIST_PARAMS,
	);
});

test("uses the first value of repeated params", () => {
	const params = normalizeUserListParams({ q: ["first", "second"] });
	assert.equal(params.q, "first");
});

test("omits default list params from the directory href", () => {
	assert.equal(buildUserListHref(DEFAULT_USER_LIST_PARAMS), "/admin/users");
});

test("keeps the directory view in the detail and breadcrumb hrefs", () => {
	const params = normalizeUserListParams({
		q: "fatimah",
		role: "user",
		sort: "oldest",
		page: "2",
		limit: "20",
	});

	assert.equal(
		buildUserListHref(params),
		"/admin/users?q=fatimah&role=user&sort=oldest&page=2&limit=20",
	);
	assert.equal(
		buildUserDetailHref("user/with space", params, 3),
		"/admin/users/user%2Fwith%20space?q=fatimah&role=user&sort=oldest&page=2&limit=20&contributionsPage=3",
	);
});

test("detail href defaults to the first contributions page", () => {
	assert.equal(
		buildUserDetailHref("abc", DEFAULT_USER_LIST_PARAMS),
		"/admin/users/abc",
	);
});

test("clamps contribution pages to the available range", () => {
	assert.equal(clampPage(1, 25, 10), 1);
	assert.equal(clampPage(3, 25, 10), 3);
	assert.equal(clampPage(9, 25, 10), 3);
	assert.equal(clampPage(0, 25, 10), 1);
	assert.equal(clampPage(2, 0, 10), 1);
});

test("keeps the first page out of the detail href query", () => {
	const params = normalizeUserListParams({ q: "fatimah" });
	assert.equal(
		buildUserDetailHref("abc", params, 1),
		"/admin/users/abc?q=fatimah",
	);
});
