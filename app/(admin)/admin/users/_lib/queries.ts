"use server";

import {
	and,
	asc,
	count,
	desc,
	eq,
	ilike,
	isNotNull,
	or,
	sql,
} from "drizzle-orm";
import { db } from "@/db";
import { institutions, users } from "@/db/schema";
import { requireAdminSession } from "@/lib/auth-helpers";
import { normalizeUserListParams } from "./list-params";

/** Escape %, _, and \ for safe use in SQL LIKE patterns (PostgreSQL default escape: \). */
function escapeLike(term: string): string {
	return term.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");
}

export type UserContributionStats = {
	total: number;
	approved: number;
	pending: number;
	rejected: number;
};

export type UserListItem = {
	id: string;
	name: string | null;
	email: string;
	role: string;
	createdAt: Date;
	contributionStats: Pick<UserContributionStats, "total" | "pending">;
};

export type UserContribution = {
	id: number;
	name: string;
	category: string;
	status: "pending" | "approved" | "rejected";
	createdAt: Date;
};

export type UserDetail = {
	user: {
		id: string;
		name: string | null;
		email: string;
		role: string;
		createdAt: Date;
	};
	contributionStats: UserContributionStats;
	contributions: UserContribution[];
	total: number;
	page: number;
	limit: number;
};

export const USER_DETAIL_PAGE_SIZE = 10;

/**
 * List accounts with only the fields and aggregate counts the directory shows.
 * Search, role, sort, and pagination are applied across every matching account.
 */
export async function getUsers(searchParams: {
	[key: string]: string | string[] | undefined;
}) {
	await requireAdminSession();

	const { q, role, sort, page, limit } = normalizeUserListParams(searchParams);
	const offset = (page - 1) * limit;

	const contributionStats = db
		.select({
			contributorId: institutions.contributorId,
			total: sql<number>`count(*)`.as("total"),
			pending:
				sql<number>`count(*) filter (where ${institutions.status} = 'pending')`.as(
					"pending",
				),
		})
		.from(institutions)
		.where(isNotNull(institutions.contributorId))
		.groupBy(institutions.contributorId)
		.as("contribution_stats");

	const conditions = [];
	if (q) {
		const pattern = `%${escapeLike(q)}%`;
		conditions.push(
			or(ilike(users.name, pattern), ilike(users.email, pattern)),
		);
	}
	if (role !== "all") {
		conditions.push(eq(users.role, role));
	}
	const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

	const orderBy =
		sort === "oldest"
			? [asc(users.createdAt), asc(users.id)]
			: sort === "contributions"
				? [
						desc(sql<number>`coalesce(${contributionStats.total}, 0)`),
						desc(users.createdAt),
						desc(users.id),
					]
				: [desc(users.createdAt), desc(users.id)];

	const [rows, countRows] = await Promise.all([
		db
			.select({
				id: users.id,
				name: users.name,
				email: users.email,
				role: users.role,
				createdAt: users.createdAt,
				total: sql<number>`coalesce(${contributionStats.total}, 0)`.mapWith(
					Number,
				),
				pending: sql<number>`coalesce(${contributionStats.pending}, 0)`.mapWith(
					Number,
				),
			})
			.from(users)
			.leftJoin(
				contributionStats,
				eq(users.id, contributionStats.contributorId),
			)
			.where(whereClause)
			.orderBy(...orderBy)
			.offset(offset)
			.limit(limit),
		db.select({ count: count() }).from(users).where(whereClause),
	]);

	const data: UserListItem[] = rows.map((row) => ({
		id: row.id,
		name: row.name,
		email: row.email,
		role: row.role,
		createdAt: row.createdAt,
		contributionStats: { total: row.total, pending: row.pending },
	}));

	return {
		users: data,
		total: countRows[0]?.count ?? 0,
		limit,
		offset,
	};
}

/**
 * Fetch one account, its contribution totals, and one page of institution rows.
 * Request-time reads keep status and contributor changes visible immediately.
 */
export async function getUserDetail(
	userId: string,
	contributionsPage = 1,
): Promise<UserDetail | null> {
	await requireAdminSession();

	const [user] = await db
		.select({
			id: users.id,
			name: users.name,
			email: users.email,
			role: users.role,
			createdAt: users.createdAt,
		})
		.from(users)
		.where(eq(users.id, userId))
		.limit(1);

	if (!user) return null;

	const page =
		Number.isFinite(contributionsPage) && contributionsPage > 0
			? Math.floor(contributionsPage)
			: 1;
	const offset = (page - 1) * USER_DETAIL_PAGE_SIZE;
	const contributionWhere = eq(institutions.contributorId, userId);

	const [statsRows, contributions, totalRows] = await Promise.all([
		db
			.select({
				total: sql<number>`count(*)`.mapWith(Number),
				approved:
					sql<number>`count(*) filter (where ${institutions.status} = 'approved')`.mapWith(
						Number,
					),
				pending:
					sql<number>`count(*) filter (where ${institutions.status} = 'pending')`.mapWith(
						Number,
					),
				rejected:
					sql<number>`count(*) filter (where ${institutions.status} = 'rejected')`.mapWith(
						Number,
					),
			})
			.from(institutions)
			.where(contributionWhere),
		db
			.select({
				id: institutions.id,
				name: institutions.name,
				category: institutions.category,
				status: institutions.status,
				createdAt: institutions.createdAt,
			})
			.from(institutions)
			.where(contributionWhere)
			.orderBy(desc(institutions.createdAt), desc(institutions.id))
			.offset(offset)
			.limit(USER_DETAIL_PAGE_SIZE),
		db.select({ count: count() }).from(institutions).where(contributionWhere),
	]);

	const stats = statsRows[0];

	return {
		user,
		contributionStats: {
			total: stats?.total ?? 0,
			approved: stats?.approved ?? 0,
			pending: stats?.pending ?? 0,
			rejected: stats?.rejected ?? 0,
		},
		contributions,
		total: totalRows[0]?.count ?? 0,
		page,
		limit: USER_DETAIL_PAGE_SIZE,
	};
}
