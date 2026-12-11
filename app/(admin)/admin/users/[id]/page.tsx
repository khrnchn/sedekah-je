import Link from "next/link";
import { notFound } from "next/navigation";
import AccountActions from "@/app/(admin)/admin/users/[id]/account-actions";
import {
	buildUserDetailHref,
	buildUserListHref,
	normalizeUserListParams,
} from "@/app/(admin)/admin/users/_lib/list-params";
import {
	queryUserDetail,
	type UserContribution,
} from "@/app/(admin)/admin/users/_lib/queries";
import { AdminLayout } from "@/components/layout/admin-layout";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { TableEmptyState } from "@/components/table-empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { requireAdminSession } from "@/lib/auth-helpers";
import { formatDateOnly } from "@/lib/date-utils";
import { INSTITUTION_STATUSES } from "@/lib/institution-constants";

interface Props {
	params: Promise<{ id: string }>;
	searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

function statusVariant(status: UserContribution["status"]) {
	if (status === INSTITUTION_STATUSES.APPROVED) return "default" as const;
	if (status === INSTITUTION_STATUSES.PENDING) return "secondary" as const;
	return "destructive" as const;
}

function firstValue(value: string | string[] | undefined): string {
	if (Array.isArray(value)) return value[0] ?? "";
	return value ?? "";
}

export default async function UserDetailPage(props: Props) {
	const [params, searchParams] = await Promise.all([
		props.params,
		props.searchParams,
	]);

	const listParams = normalizeUserListParams(searchParams);
	const rawContributionsPage = Number.parseInt(
		firstValue(searchParams.contributionsPage),
		10,
	);
	const contributionsPage =
		Number.isFinite(rawContributionsPage) && rawContributionsPage > 0
			? rawContributionsPage
			: 1;

	await requireAdminSession();
	const detail = await queryUserDetail(params.id, contributionsPage);
	if (!detail) {
		notFound();
	}

	const { user, contributionStats, contributions, total } = detail;
	const displayName = user.name?.trim() || user.email;
	const pageCount = Math.max(1, Math.ceil(total / detail.limit));

	const stats = [
		{ label: "Total", value: contributionStats.total },
		{ label: "Approved", value: contributionStats.approved },
		{ label: "Pending", value: contributionStats.pending },
		{ label: "Rejected", value: contributionStats.rejected },
	];

	return (
		<SidebarProvider>
			<AppSidebar variant="inset" />
			<SidebarInset className="min-w-0 overflow-x-hidden">
				<AdminLayout
					title={displayName}
					description="Account details and institution contributions"
					breadcrumbs={[
						{ label: "Dashboard", href: "/admin/dashboard" },
						{ label: "Users", href: buildUserListHref(listParams) },
						{ label: displayName },
					]}
				>
					<div className="space-y-6">
						<Card>
							<CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
								<div>
									<CardTitle>Account</CardTitle>
									<CardDescription>
										Details for this account and its access level.
									</CardDescription>
								</div>
								<AccountActions
									userId={user.id}
									displayName={displayName}
									isAdmin={user.role === "admin"}
								/>
							</CardHeader>
							<CardContent>
								<dl className="grid gap-4 sm:grid-cols-2">
									<div>
										<dt className="text-sm font-medium">Name</dt>
										<dd className="mt-1 break-words text-sm text-muted-foreground">
											{user.name?.trim() || "Not set"}
										</dd>
									</div>
									<div>
										<dt className="text-sm font-medium">Email</dt>
										<dd className="mt-1 break-all text-sm text-muted-foreground">
											{user.email}
										</dd>
									</div>
									<div>
										<dt className="text-sm font-medium">Role</dt>
										<dd className="mt-1">
											<Badge
												variant={
													user.role === "admin" ? "default" : "secondary"
												}
												className="capitalize"
											>
												{user.role}
											</Badge>
										</dd>
									</div>
									<div>
										<dt className="text-sm font-medium">Joined</dt>
										<dd className="mt-1 text-sm text-muted-foreground">
											{formatDateOnly(user.createdAt)}
										</dd>
									</div>
								</dl>
							</CardContent>
						</Card>

						<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
							{stats.map((stat) => (
								<Card key={stat.label}>
									<CardHeader className="p-5 pb-2">
										<CardDescription>{stat.label}</CardDescription>
									</CardHeader>
									<CardContent className="p-5 pt-0">
										<p className="text-2xl font-semibold tabular-nums">
											{stat.value}
										</p>
									</CardContent>
								</Card>
							))}
						</div>

						<Card>
							<CardHeader>
								<CardTitle>Institution contributions</CardTitle>
								<CardDescription>
									Institutions currently credited to this account, newest first.
								</CardDescription>
							</CardHeader>
							<CardContent className="space-y-4">
								{contributions.length === 0 ? (
									<TableEmptyState title="No institutions credited to this account yet." />
								) : (
									<div className="overflow-auto rounded-lg border">
										<Table>
											<TableHeader>
												<TableRow>
													<TableHead>Institution</TableHead>
													<TableHead>Category</TableHead>
													<TableHead>Status</TableHead>
													<TableHead>Institution added</TableHead>
												</TableRow>
											</TableHeader>
											<TableBody>
												{contributions.map((institution) => (
													<TableRow key={institution.id}>
														<TableCell className="max-w-[280px]">
															<Link
																href={`/admin/institutions/${institution.status}/${institution.id}`}
																className="block truncate font-medium underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
															>
																{institution.name}
															</Link>
														</TableCell>
														<TableCell className="capitalize text-muted-foreground">
															{institution.category}
														</TableCell>
														<TableCell>
															<Badge
																variant={statusVariant(institution.status)}
																className={`capitalize ${
																	institution.status ===
																	INSTITUTION_STATUSES.APPROVED
																		? "bg-green-600 hover:bg-green-600"
																		: ""
																}`}
															>
																{institution.status}
															</Badge>
														</TableCell>
														<TableCell className="whitespace-nowrap text-muted-foreground">
															{formatDateOnly(institution.createdAt)}
														</TableCell>
													</TableRow>
												))}
											</TableBody>
										</Table>
									</div>
								)}

								{total > 0 && (
									<div className="flex items-center justify-between gap-2">
										<p className="text-sm text-muted-foreground">
											Page {detail.page} of {pageCount}
										</p>
										<div className="flex items-center gap-2">
											<Button
												variant="outline"
												size="sm"
												asChild={detail.page > 1}
												disabled={detail.page <= 1}
											>
												{detail.page > 1 ? (
													<Link
														href={buildUserDetailHref(
															user.id,
															listParams,
															detail.page - 1,
														)}
													>
														Previous
													</Link>
												) : (
													<span>Previous</span>
												)}
											</Button>
											<Button
												variant="outline"
												size="sm"
												asChild={detail.page < pageCount}
												disabled={detail.page >= pageCount}
											>
												{detail.page < pageCount ? (
													<Link
														href={buildUserDetailHref(
															user.id,
															listParams,
															detail.page + 1,
														)}
													>
														Next
													</Link>
												) : (
													<span>Next</span>
												)}
											</Button>
										</div>
									</div>
								)}
							</CardContent>
						</Card>
					</div>
				</AdminLayout>
			</SidebarInset>
		</SidebarProvider>
	);
}
