import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import {
	emailTemplateAssignments as assignments,
	emailTemplateDrafts as drafts,
} from "@/db/email_templates";
import {
	createProviderTemplate,
	getProviderTemplate,
	listProviderTemplates,
	TemplateProviderError,
	updateProviderTemplate,
} from "@/lib/email/mailersend-templates";
import {
	defaultTemplateAssignment,
	lockTemplatePublishing,
	type TemplateTransaction,
} from "@/lib/email/template-assignments";
import {
	emailEvents,
	type EmailEvent,
	validateTemplateContent,
} from "@/lib/email/template-content";

type Draft = typeof drafts.$inferSelect;
type Tx = TemplateTransaction;
type DraftContent = Pick<
	Draft,
	"event" | "name" | "subject" | "html" | "plainText"
>;
type DraftReference = { id?: string; templateId?: string; revision: number };
type SavedReference = { id: string; revision: number };
export type PublishMode =
	| "publish"
	| "copy"
	| "reconcile"
	| "release"
	| "assign";

export class TemplateEditError extends Error {}

function serialized<T>(operation: (tx: Tx) => Promise<T>) {
	return db.transaction(async (tx) => {
		await lockTemplatePublishing(tx, "publish");
		return operation(tx);
	});
}

async function activeAssignments(tx: Tx) {
	const saved = await tx.select().from(assignments);
	return emailEvents.map((event) => ({
		event,
		...(saved.find((row) => row.event === event) ??
			defaultTemplateAssignment(event)),
	}));
}

type ActiveAssignment = Awaited<ReturnType<typeof activeAssignments>>[number];
function assignmentVersion(assignment: ActiveAssignment | undefined) {
	return assignment ? JSON.stringify(assignment) : undefined;
}

type DraftReader = Pick<typeof db, "select">;

async function findDraft(reader: DraftReader, reference: DraftReference) {
	const { id, templateId } = reference;
	if (!id && !templateId) return undefined;
	const [row] = await reader
		.select()
		.from(drafts)
		.where(id ? eq(drafts.id, id) : eq(drafts.templateId, templateId ?? ""));
	return row;
}

function checkRevision(row: Draft | undefined, reference: DraftReference) {
	if ((row?.revision ?? 0) !== reference.revision || (reference.id && !row)) {
		throw new TemplateEditError(
			"The draft has changed. Reload the template to get the latest version.",
		);
	}
}

export async function saveTemplateDraft(
	reference: DraftReference,
	content: DraftContent,
) {
	return serialized(async (tx) => {
		const draft = await findDraft(tx, reference);
		checkRevision(draft, reference);
		if (draft?.pendingCreation || draft?.pendingUpdate)
			throw new TemplateEditError(
				"Check the publish result before editing the draft.",
			);
		if (draft) {
			const [saved] = await tx
				.update(drafts)
				.set({ ...content, revision: draft.revision + 1 })
				.where(eq(drafts.id, draft.id))
				.returning();
			return saved;
		}
		const source = reference.templateId
			? await getProviderTemplate(reference.templateId)
			: undefined;
		const [saved] = await tx
			.insert(drafts)
			.values({
				...content,
				templateId: source?.id,
				origin:
					source?.origin === "api"
						? "api"
						: source?.origin
							? "dashboard"
							: null,
			})
			.returning();
		return saved;
	});
}

async function assign(
	tx: Tx,
	event: EmailEvent,
	templateId: string,
	subject: string,
	actor: string,
) {
	const value = {
		event,
		templateId,
		subject,
		publishedBy: actor,
		publishedAt: new Date(),
	};
	await tx
		.insert(assignments)
		.values(value)
		.onConflictDoUpdate({ target: assignments.event, set: value });
}

function validate(
	content: Pick<DraftContent, "html" | "plainText" | "subject">,
	event: EmailEvent | null,
) {
	const message = validateTemplateContent(content, event);
	if (message) throw new TemplateEditError(message);
}

async function finishPublish(
	tx: Tx,
	draft: Draft,
	templateId: string,
	actor: string,
	applyAssignment = true,
) {
	if (draft.event && applyAssignment)
		await assign(tx, draft.event, templateId, draft.subject, actor);
	const [saved] = await tx
		.update(drafts)
		.set({
			templateId,
			origin: "api",
			pendingCreation: null,
			pendingUpdate: null,
			publishedSubject: draft.subject,
			publishedBy: actor,
			publishedAt: new Date(),
			publishedRevision: draft.revision + 1,
			revision: draft.revision + 1,
		})
		.where(eq(drafts.id, draft.id))
		.returning();
	return {
		kind: "done" as const,
		draft: saved,
		assignmentChanged: !applyAssignment,
	};
}

export async function publishTemplate(
	reference: SavedReference,
	mode: PublishMode,
	actor: string,
) {
	// Read the provider copy before taking the publishing lock so slow MailerSend
	// calls never block delivery.
	const snapshot = await findDraft(db, reference);
	const remote =
		snapshot?.templateId && (mode === "publish" || mode === "assign")
			? await getProviderTemplate(snapshot.templateId)
			: undefined;

	const prepared = await serialized(async (tx) => {
		const draft = await findDraft(tx, reference);
		checkRevision(draft, reference);
		if (!draft) throw new TemplateEditError("Save the draft first.");
		if (draft.pendingUpdate) {
			if (mode !== "reconcile")
				throw new TemplateEditError(
					"Check the publish result in MailerSend first.",
				);
			await tx
				.update(drafts)
				.set({
					pendingUpdate: { ...draft.pendingUpdate, reconciling: true },
				})
				.where(eq(drafts.id, draft.id));
			return { kind: "update", fresh: false } as const;
		}
		if (draft.pendingCreation) {
			if (mode !== "reconcile" && mode !== "release")
				throw new TemplateEditError(
					"Check the publish result in MailerSend first.",
				);
			return {
				kind: "create",
				marker: draft.pendingCreation.marker,
				fresh: false,
			} as const;
		}
		if (mode === "reconcile")
			throw new TemplateEditError("No publish to check.");
		if (mode === "release")
			throw new TemplateEditError("No publish to release.");

		const active = await activeAssignments(tx);
		if (mode === "assign") {
			if (!draft.templateId || !draft.event)
				throw new TemplateEditError(
					"Choose an event and a published template.",
				);
			if (
				snapshot?.templateId !== draft.templateId ||
				!remote?.html ||
				remote.text == null
			)
				throw new TemplateEditError(
					"The MailerSend template content is incomplete.",
				);
			validate(
				{ subject: draft.subject, html: remote.html, plainText: remote.text },
				draft.event,
			);
			await assign(tx, draft.event, draft.templateId, draft.subject, actor);
			const [saved] = await tx
				.update(drafts)
				.set({
					revision: draft.revision + 1,
					publishedRevision:
						draft.publishedRevision === draft.revision
							? draft.revision + 1
							: draft.publishedRevision,
				})
				.where(eq(drafts.id, draft.id))
				.returning();
			return { kind: "done", draft: saved, assignmentChanged: false } as const;
		}

		validate(draft, draft.event);
		if (draft.templateId && mode === "publish") {
			if (draft.origin === "dashboard")
				throw new TemplateEditError("Use Publish as copy for this template.");
			for (const current of active) {
				if (
					current.templateId !== draft.templateId ||
					current.event === draft.event
				)
					continue;
				validate({ ...draft, subject: current.subject }, current.event);
			}
			if (
				snapshot?.templateId !== draft.templateId ||
				!remote ||
				(!remote.html && !remote.text)
			)
				throw new TemplateEditError(
					"The MailerSend template content is unavailable.",
				);
			// Sends keep using the stored body until the provider update is confirmed.
			await tx
				.update(drafts)
				.set({
					pendingUpdate: {
						html: remote.html ?? null,
						text: remote.text ?? null,
						expectedAssignment: assignmentVersion(
							active.find((row) => row.event === draft.event),
						),
					},
				})
				.where(eq(drafts.id, draft.id));
			return { kind: "update", fresh: true } as const;
		}

		if (
			mode === "copy" &&
			(!draft.templateId || draft.origin !== "dashboard")
		) {
			throw new TemplateEditError(
				"This template can be published without making a copy.",
			);
		}
		const marker = `sedekahje-${randomUUID()}`;
		// Commit the operation marker before calling a non-idempotent provider endpoint.
		await tx
			.update(drafts)
			.set({
				pendingCreation: {
					marker,
					expectedAssignment: assignmentVersion(
						active.find((row) => row.event === draft.event),
					),
				},
			})
			.where(eq(drafts.id, draft.id));
		return { kind: "create", marker, fresh: true } as const;
	});
	if (prepared.kind === "done") return prepared;

	if (prepared.kind === "update") {
		const draft = await findDraft(db, reference);
		if (!draft?.templateId || !draft.pendingUpdate)
			throw new TemplateEditError(
				"The publish status has changed. Reload the template.",
			);
		const desired = {
			name: draft.name,
			html: draft.html,
			text: draft.plainText,
		};
		const existing = prepared.fresh
			? undefined
			: await getProviderTemplate(draft.templateId);
		if (
			!existing ||
			existing.name !== desired.name ||
			existing.html !== desired.html ||
			existing.text !== desired.text
		) {
			try {
				await updateProviderTemplate(draft.templateId, desired);
			} catch (error) {
				if (
					error instanceof TemplateProviderError &&
					error.confirmedRejection &&
					prepared.fresh &&
					!draft.pendingUpdate.reconciling
				) {
					const needsCopy = error.status === 404 && draft.origin !== "api";
					if (needsCopy) await getProviderTemplate(draft.templateId);
					const saved = await serialized(async (tx) => {
						const current = await findDraft(tx, reference);
						if (!current?.pendingUpdate)
							throw new TemplateEditError(
								"The publish status has changed. Reload the template.",
							);
						const [row] = await tx
							.update(drafts)
							.set({
								pendingUpdate: null,
								origin: needsCopy ? "dashboard" : current.origin,
								revision: needsCopy ? current.revision + 1 : current.revision,
							})
							.where(eq(drafts.id, current.id))
							.returning();
						return row;
					});
					if (needsCopy)
						return {
							draft: saved,
							assignmentChanged: false,
							needsCopy: true,
						};
				}
				throw error;
			}
		}
		return await serialized(async (tx) => {
			const draft = await findDraft(tx, reference);
			checkRevision(draft, reference);
			if (!draft?.templateId || !draft.pendingUpdate)
				throw new TemplateEditError(
					"The publish status has changed. Reload the template.",
				);
			const current = (await activeAssignments(tx)).find(
				(row) => row.event === draft.event,
			);
			return finishPublish(
				tx,
				draft,
				draft.templateId,
				actor,
				assignmentVersion(current) === draft.pendingUpdate.expectedAssignment,
			);
		});
	}

	const draft = await findDraft(db, reference);
	const pending = draft?.pendingCreation;
	if (!draft || !pending || pending.marker !== prepared.marker)
		throw new TemplateEditError(
			"The publish status has changed. Reload the template.",
		);
	let templateId = pending.templateId;
	if (templateId) {
		if (mode === "release")
			throw new TemplateEditError(
				"Copy found. Check the publish status to continue.",
			);
	} else if (prepared.fresh) {
		const source = draft.templateId
			? await getProviderTemplate(draft.templateId)
			: undefined;
		let created: string;
		try {
			created = await createProviderTemplate({
				name: prepared.marker,
				html: draft.html,
				text: draft.plainText,
				domain_id: source?.domain?.id,
			});
		} catch (error) {
			if (error instanceof TemplateProviderError && error.confirmedRejection)
				await serialized(async (tx) => {
					const current = await findDraft(tx, reference);
					if (current?.pendingCreation?.marker === prepared.marker)
						await tx
							.update(drafts)
							.set({ pendingCreation: null })
							.where(eq(drafts.id, current.id));
				});
			throw error;
		}
		templateId = await storeTemplateId(reference, prepared.marker, created);
	} else {
		const matches = (await listProviderTemplates()).filter(
			(item) => item.name === prepared.marker,
		);
		if (mode === "release") {
			if (matches.length)
				throw new TemplateEditError(
					"Copy found. Check the publish status to continue.",
				);
			return await serialized(async (tx) => {
				const current = await findDraft(tx, reference);
				if (current?.pendingCreation?.marker !== prepared.marker)
					throw new TemplateEditError(
						"The publish status has changed. Reload the template.",
					);
				const [saved] = await tx
					.update(drafts)
					.set({
						pendingCreation: null,
						revision: current.revision + 1,
					})
					.where(eq(drafts.id, current.id))
					.returning();
				return {
					draft: saved,
					assignmentChanged: false,
					releasedDraft: true,
				};
			});
		}
		if (matches.length !== 1)
			throw new TemplateEditError(
				matches.length
					? "More than one copy found. Check the copies in MailerSend."
					: "No copy found. You can release the draft after checking the MailerSend library.",
			);
		templateId = await storeTemplateId(
			reference,
			prepared.marker,
			matches[0].id,
		);
	}

	await updateProviderTemplate(templateId, {
		name: draft.name,
		html: draft.html,
		text: draft.plainText,
	});
	return await serialized(async (tx) => {
		const current = await findDraft(tx, reference);
		const pending = current?.pendingCreation;
		if (!current || !pending || pending.marker !== prepared.marker)
			throw new TemplateEditError(
				"The publish status has changed. Reload the template.",
			);
		const assignment = (await activeAssignments(tx)).find(
			(row) => row.event === current.event,
		);
		return finishPublish(
			tx,
			current,
			templateId,
			actor,
			assignmentVersion(assignment) === pending.expectedAssignment,
		);
	});
}

async function storeTemplateId(
	reference: SavedReference,
	marker: string,
	templateId: string,
) {
	return serialized(async (tx) => {
		const draft = await findDraft(tx, reference);
		if (!draft?.pendingCreation || draft.pendingCreation.marker !== marker)
			throw new TemplateEditError(
				"The publish status has changed. Reload the template.",
			);
		await tx
			.update(drafts)
			.set({ pendingCreation: { ...draft.pendingCreation, templateId } })
			.where(eq(drafts.id, draft.id));
		return templateId;
	});
}
