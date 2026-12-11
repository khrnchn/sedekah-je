import assert from "node:assert/strict";
import { test } from "node:test";
import { inArray } from "drizzle-orm";
import {
	queryUserDetail,
	queryUsers,
} from "@/app/(admin)/admin/users/_lib/queries";
import { db } from "@/db";
import { institutions, users } from "@/db/schema";
import { env } from "@/env";

// Opt in explicitly; refuse any non-loopback database. Never use the project's real DB.
const enabled = process.env.USERS_LOCAL_TESTS === "true";
if (
	enabled &&
	!["127.0.0.1", "localhost"].includes(new URL(env.DATABASE_URL).hostname)
) {
	throw new Error(
		"User directory tests require a disposable loopback database",
	);
}
const localTest = enabled ? test : test.skip;

localTest(
	"counts contributions, sorts the directory, and clamps the detail page",
	async () => {
		const tag = `users-directory-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
		const now = Date.now();
		const insertedUsers = await db
			.insert(users)
			.values([
				{
					id: `${tag}-alpha`,
					email: `${tag}-alpha@example.test`,
					name: "Alpha",
					createdAt: new Date(now - 2_000),
				},
				{
					id: `${tag}-beta`,
					email: `${tag}-beta@example.test`,
					name: "Beta",
					createdAt: new Date(now - 1_000),
				},
				{
					id: `${tag}-gamma`,
					email: `${tag}-gamma@example.test`,
					name: "Gamma",
					createdAt: new Date(now),
				},
			])
			.returning();
		const userIds = insertedUsers.map((user) => user.id);
		const [alpha, beta, gamma] = insertedUsers;

		try {
			const alphaContributions = Array.from({ length: 12 }, (_, index) => ({
				name: `${tag}-alpha-${index}`,
				slug: `${tag}-alpha-${index}`,
				category: "masjid" as const,
				state: "Selangor" as const,
				city: "Petaling Jaya",
				status:
					index < 7
						? ("approved" as const)
						: index < 10
							? ("pending" as const)
							: ("rejected" as const),
				contributorId: alpha.id,
				createdAt: new Date(now + index),
			}));
			await db.insert(institutions).values([
				...alphaContributions,
				{
					name: `${tag}-beta-approved`,
					slug: `${tag}-beta-approved`,
					category: "surau" as const,
					state: "Selangor" as const,
					city: "Petaling Jaya",
					status: "approved" as const,
					contributorId: beta.id,
				},
				{
					name: `${tag}-beta-pending`,
					slug: `${tag}-beta-pending`,
					category: "surau" as const,
					state: "Selangor" as const,
					city: "Petaling Jaya",
					status: "pending" as const,
					contributorId: beta.id,
				},
			]);

			const directory = await queryUsers({ q: tag, sort: "contributions" });
			assert.equal(directory.total, 3);
			assert.deepEqual(
				directory.users.map((user) => user.email),
				[alpha.email, beta.email, gamma.email],
			);
			assert.deepEqual(
				directory.users.map((user) => user.contributionStats),
				[
					{ total: 12, pending: 3 },
					{ total: 2, pending: 1 },
					{ total: 0, pending: 0 },
				],
			);

			const newest = await queryUsers({ q: tag, sort: "newest" });
			assert.deepEqual(
				newest.users.map((user) => user.email),
				[gamma.email, beta.email, alpha.email],
			);

			const detail = await queryUserDetail(alpha.id, 99);
			assert.ok(detail);
			assert.equal(detail.total, 12);
			assert.equal(detail.page, 2);
			assert.equal(detail.contributions.length, 2);
			assert.deepEqual(detail.contributionStats, {
				total: 12,
				approved: 7,
				pending: 3,
				rejected: 2,
			});
		} finally {
			await db
				.delete(institutions)
				.where(inArray(institutions.contributorId, userIds));
			await db.delete(users).where(inArray(users.id, userIds));
		}
	},
);
