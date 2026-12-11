import { eq } from "drizzle-orm";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import {
	TemplateEditor,
	type TemplateEditorProps,
} from "@/app/(admin)/admin/email-templates/editor";
import { AdminLayout } from "@/components/layout/admin-layout";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { TableSkeleton } from "@/components/shared/table-skeleton";
import { TableEmptyState } from "@/components/table-empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { db } from "@/db";
import {
	emailTemplateAssignments,
	emailTemplateDrafts,
} from "@/db/email_templates";
import { AdminAuthError, requireAdminSession } from "@/lib/auth-helpers";
import { formatDateTime } from "@/lib/date-utils";
import {
	getProviderTemplate,
	listProviderTemplates,
	TemplateProviderError,
} from "@/lib/email/mailersend-templates";
import { defaultTemplateAssignment } from "@/lib/email/template-assignments";
import { emailEventDetails, emailEvents } from "@/lib/email/template-content";

const path = "/admin/email-templates";
const editorQuery = z.object({
	draft: z.uuid().optional(),
	template: z
		.string()
		.regex(/^[\w-]{1,255}$/)
		.optional(),
	new: z.literal("1").optional(),
});

async function getAssignments() {
	const saved = await db.select().from(emailTemplateAssignments);
	return emailEvents.map((event) => ({
		event,
		...defaultTemplateAssignment(event),
		publishedAt: null as Date | null,
		...saved.find((row) => row.event === event),
	}));
}

async function TemplateLibrary() {
	const [assignments, drafts, provider] = await Promise.all([
		getAssignments(),
		db
			.select({
				id: emailTemplateDrafts.id,
				templateId: emailTemplateDrafts.templateId,
				name: emailTemplateDrafts.name,
				publishedRevision: emailTemplateDrafts.publishedRevision,
				publishedSubject: emailTemplateDrafts.publishedSubject,
				revision: emailTemplateDrafts.revision,
				pendingCreation: emailTemplateDrafts.pendingCreation,
			})
			.from(emailTemplateDrafts),
		listProviderTemplates()
			.then((items) => ({ items, error: null }))
			.catch((error: unknown) => ({
				items: [],
				error:
					error instanceof TemplateProviderError
						? error.message
						: "The MailerSend library could not be loaded.",
			})),
	]);
	const pendingNames = new Set(
		drafts.map((draft) => draft.pendingCreation?.marker),
	);
	const hiddenIds = new Set(
		drafts.map((draft) => draft.pendingCreation?.templateId),
	);
	const templates = provider.items.filter(
		(item) => !pendingNames.has(item.name) && !hiddenIds.has(item.id),
	);
	const assignedIds = new Set(assignments.map((item) => item.templateId));
	const unassigned = templates.filter((item) => !assignedIds.has(item.id));
	return (
		<div className="grid max-w-5xl gap-4">
			{provider.error && (
				<p role="alert" className="text-sm text-destructive">
					{provider.error}
				</p>
			)}
			<Card>
				<CardHeader>
					<CardTitle>Event emails</CardTitle>
				</CardHeader>
				<CardContent>
					<div className="overflow-auto rounded-lg border">
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Event</TableHead>
									<TableHead>Template</TableHead>
									<TableHead>Subject</TableHead>
									<TableHead>Status</TableHead>
									<TableHead>Published</TableHead>
									<TableHead className="text-right">Action</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{assignments.map((item) => {
									const template = templates.find(
										(candidate) => candidate.id === item.templateId,
									);
									const draft = drafts.find(
										(candidate) => candidate.templateId === item.templateId,
									);
									const hasChanges =
										draft && draft.publishedRevision !== draft.revision;
									return (
										<TableRow key={item.event}>
											<TableCell className="font-medium">
												{emailEventDetails[item.event].label}
											</TableCell>
											<TableCell className="text-muted-foreground">
												{item.templateId
													? (template?.name ?? item.templateId)
													: "Not assigned"}
											</TableCell>
											<TableCell className="max-w-[320px] truncate text-muted-foreground">
												{item.subject}
											</TableCell>
											<TableCell>
												{hasChanges ? (
													<Badge variant="secondary">Draft</Badge>
												) : item.templateId ? (
													<Badge variant="outline">Live</Badge>
												) : null}
											</TableCell>
											<TableCell className="whitespace-nowrap text-muted-foreground">
												{item.publishedAt
													? formatDateTime(item.publishedAt)
													: "-"}
											</TableCell>
											<TableCell className="text-right">
												{item.templateId && (
													<Button asChild variant="outline" size="sm">
														<Link
															href={
																draft
																	? `${path}?draft=${draft.id}`
																	: `${path}?template=${encodeURIComponent(item.templateId)}`
															}
														>
															Edit
														</Link>
													</Button>
												)}
											</TableCell>
										</TableRow>
									);
								})}
							</TableBody>
						</Table>
					</div>
				</CardContent>
			</Card>
			<Card>
				<CardHeader className="flex-row items-center justify-between gap-2">
					<CardTitle>Other templates</CardTitle>
					<Button asChild size="sm">
						<Link href={`${path}?new=1`}>New template</Link>
					</Button>
				</CardHeader>
				<CardContent>
					{!unassigned.length ? (
						<TableEmptyState
							title={
								provider.error
									? "Templates could not be loaded."
									: "Every MailerSend template is assigned to an event."
							}
						/>
					) : (
						<div className="overflow-auto rounded-lg border">
							<Table>
								<TableHeader>
									<TableRow>
										<TableHead>Template</TableHead>
										<TableHead>Subject</TableHead>
										<TableHead>Status</TableHead>
										<TableHead className="text-right">Action</TableHead>
									</TableRow>
								</TableHeader>
								<TableBody>
									{unassigned.map((template) => {
										const draft = drafts.find(
											(item) => item.templateId === template.id,
										);
										const hasChanges =
											draft && draft.publishedRevision !== draft.revision;
										return (
											<TableRow key={template.id}>
												<TableCell className="font-medium">
													{template.name}
												</TableCell>
												<TableCell className="max-w-[320px] truncate text-muted-foreground">
													{draft?.publishedSubject ?? "-"}
												</TableCell>
												<TableCell>
													{hasChanges && (
														<Badge variant="secondary">Draft</Badge>
													)}
												</TableCell>
												<TableCell className="text-right">
													<Button asChild variant="outline" size="sm">
														<Link
															href={
																draft
																	? `${path}?draft=${draft.id}`
																	: `${path}?template=${encodeURIComponent(template.id)}`
															}
														>
															Edit
														</Link>
													</Button>
												</TableCell>
											</TableRow>
										);
									})}
								</TableBody>
							</Table>
						</div>
					)}
				</CardContent>
			</Card>
			{drafts.some(
				(draft) =>
					!templates.some((template) => template.id === draft.templateId),
			) && (
				<Card>
					<CardHeader>
						<CardTitle>Saved drafts</CardTitle>
					</CardHeader>
					<CardContent>
						<ul className="divide-y">
							{drafts
								.filter(
									(draft) =>
										!templates.some(
											(template) => template.id === draft.templateId,
										),
								)
								.map((draft) => (
									<li
										key={draft.id}
										className="py-3 [overflow-wrap:anywhere] first:pt-0 last:pb-0"
									>
										<Link
											href={`${path}?draft=${draft.id}`}
											className="font-medium underline underline-offset-4"
										>
											{draft.name}
										</Link>
									</li>
								))}
						</ul>
					</CardContent>
				</Card>
			)}
		</div>
	);
}

async function TemplateEditorPage({
	query,
}: {
	query: z.infer<typeof editorQuery>;
}) {
	const [draft] =
		query.draft || query.template
			? await db
					.select()
					.from(emailTemplateDrafts)
					.where(
						query.draft
							? eq(emailTemplateDrafts.id, query.draft)
							: eq(emailTemplateDrafts.templateId, query.template ?? ""),
					)
			: [];
	if (query.draft && !draft) notFound();
	if (query.template && !query.draft && draft)
		redirect(`${path}?draft=${draft.id}`);
	let editor: TemplateEditorProps = {
		origin: null,
		revision: 0,
		pendingPublish: null,
		event: null,
		name: "",
		subject: "",
		html: "",
		plainText: "",
	};
	if (draft) {
		editor = {
			id: draft.id,
			templateId: draft.templateId ?? undefined,
			origin: draft.origin,
			revision: draft.revision,
			pendingPublish: draft.pendingUpdate
				? "update"
				: draft.pendingCreation
					? "create"
					: null,
			event: draft.event,
			name: draft.name,
			subject: draft.subject,
			html: draft.html,
			plainText: draft.plainText,
		};
	} else if (query.template) {
		try {
			const [provider, assignments] = await Promise.all([
				getProviderTemplate(query.template),
				getAssignments(),
			]);
			const assigned = assignments.find(
				(item) => item.templateId === provider.id,
			);
			editor = {
				...editor,
				templateId: provider.id,
				origin:
					provider.origin === "api"
						? "api"
						: provider.origin
							? "dashboard"
							: null,
				event: assigned?.event ?? null,
				subject: assigned?.subject ?? "",
				name: provider.name,
				html: provider.html ?? "",
				plainText: provider.text ?? "",
			};
		} catch (error) {
			if (error instanceof TemplateProviderError && error.status === 404)
				notFound();
			return (
				<p role="alert" className="text-sm text-destructive">
					{error instanceof TemplateProviderError
						? error.message
						: "The template could not be loaded."}
				</p>
			);
		}
	}
	return (
		<TemplateEditor key={editor.id ?? editor.templateId ?? "new"} {...editor} />
	);
}

export default async function EmailTemplatesPage({
	searchParams,
}: {
	searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
	try {
		await requireAdminSession();
	} catch (error) {
		if (error instanceof AdminAuthError) redirect("/");
		throw error;
	}
	const parsed = editorQuery.safeParse(await searchParams);
	if (!parsed.success) notFound();
	const query = parsed.data;
	const editing = Boolean(query.draft || query.template || query.new);
	return (
		<SidebarProvider>
			<AppSidebar variant="inset" />
			<SidebarInset className="min-w-0">
				<AdminLayout
					title={
						editing
							? query.new
								? "New template"
								: "Edit template"
							: "Email Templates"
					}
					description={
						editing
							? "Edit the content, save a draft, then publish it to MailerSend."
							: "Choose which MailerSend template each email event sends, and edit their content."
					}
					breadcrumbs={[
						{ label: "Dashboard", href: "/admin/dashboard" },
						{ label: "Email Templates", href: editing ? path : undefined },
						...(editing
							? [{ label: query.new ? "New template" : "Edit template" }]
							: []),
					]}
				>
					{editing ? (
						<TemplateEditorPage query={query} />
					) : (
						<Suspense fallback={<TableSkeleton columns={2} rows={6} />}>
							<TemplateLibrary />
						</Suspense>
					)}
				</AdminLayout>
			</SidebarInset>
		</SidebarProvider>
	);
}
