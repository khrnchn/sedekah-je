"use server";

import { and, count, desc, eq, sql } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { headers } from "next/headers";
import { auth } from "@/auth";
import { db } from "@/db";
import { institutions } from "@/db/schema";
import { submissionVersion } from "@/lib/features/institution-review/submission-version";
import { normalizeInstitutionCategory } from "@/lib/institution-categories";
import type { categories, states } from "@/lib/institution-constants";

export interface MyContributionsStats {
	totalContributions: number;
	approvedContributions: number;
	pendingContributions: number;
	rejectedContributions: number;
}

export interface ContributionItem {
	id: string;
	name: string;
	status: "pending" | "approved" | "rejected";
	date: string; // ISO string
	type: string;
	slug: string;
	adminNotes: string | null;
}

export interface MyContributionsResponse {
	stats: MyContributionsStats;
	contributions: ContributionItem[];
}

type FetchType = "all" | "stats" | "contributions";

export async function getMyContributions(
	fetchType: FetchType = "all",
): Promise<Partial<MyContributionsResponse> | null> {
	const hdrs = await headers();
	const session = await auth.api.getSession({ headers: hdrs });

	if (!session) {
		return null;
	}

	const { id: userId } = session.user;

	return unstable_cache(
		async () => {
			let stats: MyContributionsStats | undefined;
			let contributions: ContributionItem[] | undefined;

			if (fetchType === "all" || fetchType === "stats") {
				const [statsResult] = await db
					.select({
						totalContributions: count(),
						approvedContributions: count(
							sql`CASE WHEN ${institutions.status} = 'approved' THEN 1 END`,
						),
						pendingContributions: count(
							sql`CASE WHEN ${institutions.status} = 'pending' THEN 1 END`,
						),
						rejectedContributions: count(
							sql`CASE WHEN ${institutions.status} = 'rejected' THEN 1 END`,
						),
					})
					.from(institutions)
					.where(eq(institutions.contributorId, userId));

				stats = {
					totalContributions: statsResult.totalContributions,
					approvedContributions: statsResult.approvedContributions,
					pendingContributions: statsResult.pendingContributions,
					rejectedContributions: statsResult.rejectedContributions,
				};
			}

			if (fetchType === "all" || fetchType === "contributions") {
				const results = await db
					.select({
						id: institutions.id,
						name: institutions.name,
						status: institutions.status,
						createdAt: institutions.createdAt,
						category: institutions.category,
						slug: institutions.slug,
						adminNotes: institutions.adminNotes,
					})
					.from(institutions)
					.where(eq(institutions.contributorId, userId))
					.orderBy(desc(institutions.createdAt));

				contributions = results.map((inst) => ({
					id: inst.id.toString(),
					name: inst.name,
					status: inst.status as ContributionItem["status"],
					date: inst.createdAt?.toISOString() ?? "",
					type: normalizeInstitutionCategory(inst.category),
					slug: inst.slug,
					adminNotes: inst.adminNotes ?? null,
				}));
			}

			return { stats, contributions };
		},
		[`my-contributions:${userId}:${fetchType}`],
		{
			revalidate: 300,
			tags: [
				"user-contributions",
				`user-contributions:${userId}`,
				`user-contributions:${userId}:${fetchType}`,
			],
		},
	)();
}

export async function getContributionStats() {
	const data = await getMyContributions("stats");
	return data?.stats ?? null;
}

export async function getContributionList() {
	const data = await getMyContributions("contributions");
	return data?.contributions ?? [];
}

export interface PendingSubmissionForOwner {
	id: string;
	name: string;
	status: "pending";
	category: (typeof categories)[number];
	state: (typeof states)[number];
	city: string;
	address: string | null;
	coords: [number, number] | null;
	qrImage: string | null;
	qrContent: string | null;
	supportedPayment: string[] | null;
	socialMedia: {
		facebook?: string;
		instagram?: string;
		website?: string;
	} | null;
	contributorRemarks: string | null;
	sourceUrl: string | null;
	createdAt: string;
	version: string;
}

/**
 * Private read for the contributor's own pending submission. The version is what
 * the edit form sends back so a save cannot overwrite a newer submission or a
 * reviewer's decision.
 */
export async function getPendingSubmissionForOwner(
	institutionId: string,
): Promise<PendingSubmissionForOwner | null> {
	const hdrs = await headers();
	const session = await auth.api.getSession({ headers: hdrs });

	if (!session?.user?.id) {
		return null;
	}

	const parsedId = Number.parseInt(institutionId, 10);
	if (!Number.isSafeInteger(parsedId) || parsedId <= 0) {
		return null;
	}

	const [inst] = await db
		.select({
			id: institutions.id,
			name: institutions.name,
			category: institutions.category,
			state: institutions.state,
			city: institutions.city,
			address: institutions.address,
			coords: institutions.coords,
			qrImage: institutions.qrImage,
			qrContent: institutions.qrContent,
			supportedPayment: institutions.supportedPayment,
			socialMedia: institutions.socialMedia,
			contributorRemarks: institutions.contributorRemarks,
			sourceUrl: institutions.sourceUrl,
			createdAt: institutions.createdAt,
		})
		.from(institutions)
		.where(
			and(
				eq(institutions.id, parsedId),
				eq(institutions.contributorId, session.user.id),
				eq(institutions.status, "pending"),
			),
		)
		.limit(1);

	if (!inst) {
		return null;
	}

	return {
		id: inst.id.toString(),
		name: inst.name,
		status: "pending",
		category: normalizeInstitutionCategory(inst.category),
		state: inst.state,
		city: inst.city,
		address: inst.address ?? null,
		coords: inst.coords ?? null,
		qrImage: inst.qrImage ?? null,
		qrContent: inst.qrContent ?? null,
		supportedPayment: inst.supportedPayment ?? null,
		socialMedia: inst.socialMedia ?? null,
		contributorRemarks: inst.contributorRemarks ?? null,
		sourceUrl: inst.sourceUrl ?? null,
		createdAt: inst.createdAt?.toISOString() ?? "",
		version: submissionVersion(inst),
	};
}

export interface InstitutionForEdit {
	id: string;
	name: string;
	qrImage: string | null;
	qrContent: string | null;
}

export async function getInstitutionForEdit(
	institutionId: string,
): Promise<InstitutionForEdit | null> {
	const hdrs = await headers();
	const session = await auth.api.getSession({ headers: hdrs });

	if (!session?.user?.id) {
		return null;
	}

	const [inst] = await db
		.select({
			id: institutions.id,
			name: institutions.name,
			qrImage: institutions.qrImage,
			qrContent: institutions.qrContent,
			contributorId: institutions.contributorId,
			status: institutions.status,
		})
		.from(institutions)
		.where(
			and(
				eq(institutions.id, Number.parseInt(institutionId, 10)),
				eq(institutions.contributorId, session.user.id),
				eq(institutions.status, "rejected"),
			),
		)
		.limit(1);

	if (!inst) {
		return null;
	}

	return {
		id: inst.id.toString(),
		name: inst.name,
		qrImage: inst.qrImage ?? null,
		qrContent: inst.qrContent ?? null,
	};
}
