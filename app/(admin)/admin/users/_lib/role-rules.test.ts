import assert from "node:assert/strict";
import { test } from "node:test";
import { canRemoveAdminRole } from "@/app/(admin)/admin/users/_lib/role-rules";

test("allows removing admin from another account when one admin remains", () => {
	assert.equal(canRemoveAdminRole(1, "self", "other"), true);
});

test("blocks the last admin from removing their own admin role", () => {
	assert.equal(canRemoveAdminRole(1, "self", "self"), false);
});

test("allows a last admin to keep their own role when other admins exist", () => {
	assert.equal(canRemoveAdminRole(2, "self", "self"), true);
});

test("allows demoting an account that is not an admin when no admins remain", () => {
	assert.equal(canRemoveAdminRole(0, "self", "other"), true);
});
