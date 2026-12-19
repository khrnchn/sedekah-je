import { and, desc, eq, isNotNull, isNull, lt } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import Link from "next/link";
import { AdminLayout } from "@/components/layout/admin-layout";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { Button } from "@/components/ui/button";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { db } from "@/db";
import { suggestions } from "@/db/schema";
import { requireAdminSession } from "@/lib/auth-helpers";
import {
	categories,
	categoryLabels,
	isSuggestionCategory,
} from "@/lib/suggestion-categories";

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

export default async function Inbox({
	searchParams,
}: {
	searchParams: Promise<{
		status?: string;
		before?: string;
		category?: string;
	}>;
}) {
	await requireAdminSession();
	const params = await searchParams;
	const reviewed = params.status === "reviewed";
	const category = isSuggestionCategory(params.category)
		? params.category
		: undefined;
	function inboxUrl(showReviewed: boolean, filter?: string, cursor?: number) {
		const query = new URLSearchParams();
		if (showReviewed) query.set("status", "reviewed");
		if (filter) query.set("category", filter);
		if (cursor) query.set("before", String(cursor));
		return query.size
			? "/admin/cadangan?" + query.toString()
			: "/admin/cadangan";
	}
	const before = Number(params.before);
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
		<SidebarProvider>
			<AppSidebar variant="inset" />
			<SidebarInset>
				<AdminLayout
					title="Peti Cadangan"
					description="Cadangan daripada pengguna sedekah.je"
					breadcrumbs={[
						{ label: "Dashboard", href: "/admin/dashboard" },
						{ label: "Peti Cadangan" },
					]}
				>
					<div className="space-y-4">
						<nav aria-label="Status cadangan" className="flex gap-2">
							{["Baharu", "Sudah disemak"].map((label, i) => (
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
						<nav
							aria-label="Kategori cadangan"
							className="flex flex-wrap gap-2"
						>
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
										{key ? categoryLabels[key] : "Semua"}
									</Link>
								</Button>
							))}
						</nav>
						<div className="divide-y rounded-lg border">
							{!rows.length && (
								<p className="p-6 text-center text-muted-foreground">
									Tiada cadangan dalam senarai ini.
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
										{row.createdAt.toLocaleString("ms-MY", {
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
											{reviewed ? "Buka semula" : "Tandakan sudah disemak"}
										</Button>
									</form>
								</article>
							))}
						</div>
						{rows.length > 20 && (
							<Button asChild variant="outline">
								<Link href={inboxUrl(reviewed, category, rows[19].id)}>
									Cadangan terdahulu
								</Link>
							</Button>
						)}
					</div>
				</AdminLayout>
			</SidebarInset>
		</SidebarProvider>
	);
}
