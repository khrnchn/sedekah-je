import { and, desc, eq, isNotNull, isNull, lt } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { db } from "@/db";
import { suggestions } from "@/db/schema";
import { requireAdminSession } from "@/lib/auth-helpers";
import {
	categories,
	type SuggestionCategory,
	isSuggestionCategory,
} from "@/lib/suggestion-categories";
import { InboxShell } from "./inbox-shell";
import { InboxSkeleton } from "./inbox-skeleton";

const categoryLabels: Record<SuggestionCategory, string> = {
	feature: "Feature request",
	improvement: "Improvement",
	bug: "Bug report",
	design: "Design",
	other: "Other",
};

async function review(id: number, reviewed: boolean) {
	"use server";
	await requireAdminSession();
	if (!Number.isSafeInteger(id) || typeof reviewed !== "boolean")
		throw new Error("Invalid suggestion");
	await db
		.update(suggestions)
		.set({ reviewedAt: reviewed ? new Date() : null })
		.where(eq(suggestions.id, id));
	revalidatePath("/admin/cadangan");
}

function inboxUrl(showReviewed: boolean, filter?: string, cursor?: number) {
	const query = new URLSearchParams();
	if (showReviewed) query.set("status", "reviewed");
	if (filter) query.set("category", filter);
	if (cursor) query.set("before", String(cursor));
	return query.size ? "/admin/cadangan?" + query.toString() : "/admin/cadangan";
}

export default async function Inbox({
	searchParams,
}: {
	searchParams: Promise<{
		status?: string;
		before?: string;
		category?: string;
	}>;
}) {
	const params = await searchParams;
	const reviewed = params.status === "reviewed";
	const category = isSuggestionCategory(params.category)
		? params.category
		: undefined;
	const before = Number(params.before);
	return (
		<InboxShell>
			<div className="space-y-4">
				<nav aria-label="Suggestion status" className="flex gap-2">
					{["New", "Reviewed"].map((label, i) => (
						<Button
							key={label}
							asChild
							variant={reviewed === Boolean(i) ? "default" : "outline"}
						>
							<Link
								aria-current={reviewed === Boolean(i) ? "page" : undefined}
								href={inboxUrl(Boolean(i), category)}
							>
								{label}
							</Link>
						</Button>
					))}
				</nav>
				<nav aria-label="Suggestion category" className="flex flex-wrap gap-2">
					{[undefined, ...categories].map((key) => (
						<Button
							size="sm"
							key={key ?? "all"}
							asChild
							variant={category === key ? "secondary" : "ghost"}
						>
							<Link
								aria-current={category === key ? "page" : undefined}
								href={inboxUrl(reviewed, key)}
							>
								{key ? categoryLabels[key] : "All"}
							</Link>
						</Button>
					))}
				</nav>

				<Suspense
					key={inboxUrl(reviewed, category, before)}
					fallback={<InboxSkeleton />}
				>
					<SuggestionList
						reviewed={reviewed}
						category={category}
						before={before}
					/>
				</Suspense>
			</div>
		</InboxShell>
	);
}

async function SuggestionList({
	reviewed,
	category,
	before,
}: {
	reviewed: boolean;
	category?: SuggestionCategory;
	before: number;
}) {
	await requireAdminSession();
	const rows = await db
		.select()
		.from(suggestions)
		.where(
			and(
				category ? eq(suggestions.category, category) : undefined,
				reviewed
					? isNotNull(suggestions.reviewedAt)
					: isNull(suggestions.reviewedAt),
				Number.isSafeInteger(before) && before > 0 && before <= 2147483647
					? lt(suggestions.id, before)
					: undefined,
			),
		)
		.orderBy(desc(suggestions.id))
		.limit(21);
	return (
		<>
			{" "}
			<div className="divide-y rounded-lg border">
				{!rows.length && (
					<p className="p-6 text-center text-muted-foreground">
						No suggestions match these filters.
					</p>
				)}
				{rows.slice(0, 20).map((row) => (
					<article key={row.id} className="space-y-3 p-4">
						<span className="mr-3 text-sm font-medium">
							{categoryLabels[row.category]}
						</span>
						<time
							className="text-sm text-muted-foreground"
							dateTime={row.createdAt.toISOString()}
						>
							{row.createdAt.toLocaleString("en-MY", {
								timeZone: "Asia/Kuala_Lumpur",
								dateStyle: "medium",
								timeStyle: "short",
							})}
						</time>
						<p
							className="whitespace-pre-wrap [overflow-wrap:anywhere]"
							data-ph-no-capture="true"
						>
							{row.message}
						</p>
						<form action={review.bind(null, row.id, !reviewed)}>
							<Button size="sm" variant="outline">
								{reviewed ? "Reopen" : "Mark as reviewed"}
							</Button>
						</form>
					</article>
				))}
			</div>
			{rows.length > 20 && (
				<Button asChild variant="outline">
					<Link href={inboxUrl(reviewed, category, rows[19].id)}>
						Older suggestions
					</Link>
				</Button>
			)}
		</>
	);
}
