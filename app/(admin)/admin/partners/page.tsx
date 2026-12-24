import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { AdminLayout } from "@/components/layout/admin-layout";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { TableEmptyState } from "@/components/table-empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { db } from "@/db";
import { partnerWebhookEvents, partnerWebhooks } from "@/db/partners";
import { requireAdminSession } from "@/lib/auth-helpers";
import { listPartnerApplications } from "@/lib/features/partners/store";
import { partnerWebhookSetupPrompt } from "@/lib/features/partners/webhook-setup";
import {
	ManageCredentialForm,
	ManageWebhookForm,
	ResendWebhookForm,
	ReviewApplicationForm,
	WebhookSetupPrompt,
} from "./forms";

const statusVariants = {
	unverified: "outline",
	pending: "warning",
	approved: "success",
	rejected: "secondary",
} as const;

export default async function AdminPartnersPage({
	searchParams,
}: PageProps<"/admin/partners">) {
	await requireAdminSession();
	const rawPage = (await searchParams).page;
	const page =
		typeof rawPage === "string" && /^[1-9]\d{0,5}$/.test(rawPage)
			? Number(rawPage)
			: 1;
	const rows = await listPartnerApplications((page - 1) * 25);

	return (
		<SidebarProvider>
			<AppSidebar variant="inset" />
			<SidebarInset className="min-w-0">
				<AdminLayout
					title="Partner applications"
					description="Review verified applications and manage partner API keys and webhooks."
					breadcrumbs={[{ label: "Partners" }]}
				>
					{rows.length === 0 && (
						<TableEmptyState
							title={
								page === 1
									? "No partner applications yet."
									: "No applications on this page."
							}
							action={
								page > 1 && (
									<Button asChild variant="outline" size="sm">
										<Link href="/admin/partners">Back to first page</Link>
									</Button>
								)
							}
						/>
					)}
					<div className="mx-auto w-full max-w-4xl space-y-4 empty:hidden">
						{rows.slice(0, 25).map((row) => (
							<section key={row.id}>
								<Card>
									<CardHeader className="flex-row flex-wrap items-start justify-between gap-2 space-y-0 p-4 sm:p-6">
										<h2 className="min-w-0 break-words text-lg font-semibold tracking-tight">
											{row.organization} · {row.app}
										</h2>
										<Badge
											variant={statusVariants[row.status]}
											className="shrink-0 capitalize"
										>
											{row.status}
										</Badge>
									</CardHeader>
									<CardContent className="space-y-4 px-4 pb-4 sm:px-6 sm:pb-6">
										<dl className="grid gap-3 text-sm [overflow-wrap:anywhere] sm:grid-cols-2">
											<div>
												<dt className="text-muted-foreground">Website</dt>
												<dd>{row.website}</dd>
											</div>
											<div>
												<dt className="text-muted-foreground">
													Verified contact email
												</dt>
												<dd>{row.email}</dd>
											</div>
											<div>
												<dt className="text-muted-foreground">
													Applicant account
												</dt>
												<dd>{row.applicantEmail ?? "Unavailable"}</dd>
											</div>
											<div>
												<dt className="text-muted-foreground">
													Monthly requests
												</dt>
												<dd className="tabular-nums">{row.monthlyVolume}</dd>
											</div>
											<div>
												<dt className="text-muted-foreground">
													Requested scopes
												</dt>
												<dd className="font-mono text-xs">
													{row.scopes.join(", ")}
												</dd>
											</div>
											<div className="sm:col-span-2">
												<dt className="text-muted-foreground">Use case</dt>
												<dd className="whitespace-pre-wrap">{row.useCase}</dd>
											</div>
											{row.expiresAt && (
												<div className="sm:col-span-2">
													<dt className="text-muted-foreground">
														Key expires (UTC)
													</dt>
													<dd>
														<time dateTime={row.expiresAt.toISOString()}>
															{row.expiresAt.toISOString()}
														</time>
													</dd>
												</div>
											)}
										</dl>
										{(row.status === "pending" || row.partnerId) && (
											<div className="border-t pt-4">
												{row.status === "pending" && (
													<ReviewApplicationForm
														id={row.id}
														requestedScopes={row.scopes}
													/>
												)}
												{row.partnerId && row.approvedScopes && (
													<ManageCredentialForm
														partnerId={row.partnerId}
														credentialId={row.credentialId}
														approvedScopes={row.approvedScopes}
													/>
												)}
											</div>
										)}
										{row.partnerId && (
											<PartnerWebhooks
												partnerId={row.partnerId}
												organization={row.organization}
											/>
										)}
									</CardContent>
								</Card>
							</section>
						))}
						{rows.length > 0 && (page > 1 || rows.length > 25) && (
							<nav
								aria-label="Applications pages"
								className="flex flex-wrap gap-2"
							>
								{page > 1 && (
									<Button asChild variant="outline" size="sm">
										<Link href={`?page=${page - 1}`}>Previous page</Link>
									</Button>
								)}
								{rows.length > 25 && (
									<Button asChild variant="outline" size="sm">
										<Link href={`?page=${page + 1}`}>Next page</Link>
									</Button>
								)}
							</nav>
						)}
					</div>
				</AdminLayout>
			</SidebarInset>
		</SidebarProvider>
	);
}

async function PartnerWebhooks({
	partnerId,
	organization,
}: {
	partnerId: string;
	organization: string;
}) {
	const [[endpoint], deliveries] = await Promise.all([
		db
			.select({ id: partnerWebhooks.endpointId, url: partnerWebhooks.url })
			.from(partnerWebhooks)
			.where(eq(partnerWebhooks.partnerId, partnerId)),
		db
			.select({
				id: partnerWebhookEvents.id,
				endpointId: partnerWebhookEvents.endpointId,
				institutionId: partnerWebhookEvents.institutionId,
				status: partnerWebhookEvents.status,
				deliveryStatus: partnerWebhookEvents.deliveryStatus,
				attempts: partnerWebhookEvents.attempts,
				createdAt: partnerWebhookEvents.createdAt,
				lastHttpStatus: partnerWebhookEvents.lastHttpStatus,
			})
			.from(partnerWebhookEvents)
			.where(eq(partnerWebhookEvents.partnerId, partnerId))
			.orderBy(
				desc(partnerWebhookEvents.createdAt),
				desc(partnerWebhookEvents.id),
			)
			.limit(10),
	]);
	return (
		<section className="space-y-3 border-t pt-4">
			<WebhookSetupPrompt
				partnerId={partnerId}
				prompt={partnerWebhookSetupPrompt(organization)}
			/>
			<ManageWebhookForm partnerId={partnerId} endpoint={endpoint} />
			{deliveries.length > 0 && (
				<>
					<h3 className="text-sm font-medium">Recent webhook deliveries</h3>
					<ul className="divide-y rounded-lg border px-3">
						{deliveries.map((event) => {
							const current = event.endpointId === endpoint?.id;
							const status = event.deliveryStatus;
							return (
								<li
									key={event.id}
									className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
								>
									<div>
										<code>institution.{event.status}</code> · #
										{event.institutionId}
										<p className="text-muted-foreground">
											<span className="capitalize">{status}</span> ·{" "}
											{event.attempts}{" "}
											{event.attempts === 1 ? "attempt" : "attempts"}
											{event.lastHttpStatus !== null &&
												` · HTTP ${event.lastHttpStatus}`}
											{" · "}
											<time dateTime={event.createdAt.toISOString()}>
												{event.createdAt.toISOString()}
											</time>
										</p>
									</div>
									{current &&
										(status === "failed" || status === "delivered") && (
											<ResendWebhookForm
												partnerId={partnerId}
												eventId={event.id}
											/>
										)}
								</li>
							);
						})}
					</ul>
				</>
			)}
		</section>
	);
}
