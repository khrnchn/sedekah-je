import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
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
import { defaultTemplateAssignment } from "@/lib/email/template-assignments";
import {
	emailEvents,
	type EmailEvent,
	validateTemplateContent,
} from "@/lib/email/template-content";

type Draft = typeof drafts.$inferSelect;
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type DraftContent = Pick<
	Draft,
	"event" | "name" | "subject" | "html" | "plainText"
>;
type DraftReference = { id?: string; templateId?: string; revision: number };
type SavedReference = { id: string; revision: number };
export type PublishMode = "publish" | "copy" | "reconcile" | "assign";

export class TemplateEditError extends Error {}

function serialized<T>(operation: (tx: Tx) => Promise<T>) {
	return db.transaction(async (tx) => {
		await tx.execute(sql`select pg_advisory_xact_lock(680412, 1)`);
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

async function findDraft(tx: Tx, reference: DraftReference) {
	const { id, templateId } = reference;
	if (!id && !templateId) return undefined;
	const [row] = await tx
		.select()
		.from(drafts)
		.where(id ? eq(drafts.id, id) : eq(drafts.templateId, templateId ?? ""));
	return row;
}

function checkRevision(row: Draft | undefined, reference: DraftReference) {
	if ((row?.revision ?? 0) !== reference.revision || (reference.id && !row)) {
		throw new TemplateEditError(
			"Draf telah berubah. Muat semula templat untuk mendapatkan versi terkini.",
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
		if (draft?.pendingCreation)
			throw new TemplateEditError(
				"Semak hasil penerbitan sebelum mengubah draf.",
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
	const prepared = await serialized(async (tx) => {
		const draft = await findDraft(tx, reference);
		checkRevision(draft, reference);
		if (!draft) throw new TemplateEditError("Simpan draf dahulu.");
		if (draft.pendingCreation) {
			if (mode !== "reconcile")
				throw new TemplateEditError(
					"Semak hasil penerbitan di MailerSend dahulu.",
				);
			return {
				kind: "create",
				marker: draft.pendingCreation.marker,
				fresh: false,
			} as const;
		}
		if (mode === "reconcile")
			throw new TemplateEditError("Tiada penerbitan untuk disemak.");

		const active = await activeAssignments(tx);
		if (mode === "assign") {
			if (!draft.templateId || !draft.event)
				throw new TemplateEditError(
					"Pilih peristiwa dan templat yang telah diterbitkan.",
				);
			const remote = await getProviderTemplate(draft.templateId);
			if (!remote.html || remote.text == null)
				throw new TemplateEditError(
					"Kandungan templat MailerSend tidak lengkap.",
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
				throw new TemplateEditError(
					"Pilih Terbitkan sebagai salinan untuk templat ini.",
				);
			for (const current of active) {
				if (
					current.templateId !== draft.templateId ||
					current.event === draft.event
				)
					continue;
				validate({ ...draft, subject: current.subject }, current.event);
			}
			try {
				await updateProviderTemplate(draft.templateId, {
					name: draft.name,
					html: draft.html,
					text: draft.plainText,
				});
			} catch (error) {
				if (
					!(error instanceof TemplateProviderError) ||
					error.status !== 404 ||
					draft.origin === "api"
				)
					throw error;
				await getProviderTemplate(draft.templateId);
				const [saved] = await tx
					.update(drafts)
					.set({ origin: "dashboard", revision: draft.revision + 1 })
					.where(eq(drafts.id, draft.id))
					.returning();
				return {
					kind: "done",
					draft: saved,
					assignmentChanged: false,
					needsCopy: true,
				} as const;
			}
			return finishPublish(tx, draft, draft.templateId, actor);
		}

		if (
			mode === "copy" &&
			(!draft.templateId || draft.origin !== "dashboard")
		) {
			throw new TemplateEditError(
				"Templat ini boleh diterbitkan tanpa membuat salinan.",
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

	const creation = await serialized(async (tx) => {
		const draft = await findDraft(tx, reference);
		const pending = draft?.pendingCreation;
		if (!draft || !pending || pending.marker !== prepared.marker) {
			throw new TemplateEditError(
				"Status penerbitan telah berubah. Muat semula templat.",
			);
		}
		if (pending.templateId) return { templateId: pending.templateId };
		let templateId: string | undefined;
		if (prepared.fresh) {
			try {
				const source = draft.templateId
					? await getProviderTemplate(draft.templateId)
					: undefined;
				templateId = await createProviderTemplate({
					name: pending.marker,
					html: draft.html,
					text: draft.plainText,
					domain_id: source?.domain?.id,
				});
			} catch (error) {
				if (
					error instanceof TemplateProviderError &&
					error.confirmedRejection
				) {
					await tx
						.update(drafts)
						.set({ pendingCreation: null })
						.where(eq(drafts.id, draft.id));
				}
				return { error };
			}
		} else {
			const matches = (await listProviderTemplates()).filter(
				(item) => item.name === pending.marker,
			);
			if (matches.length !== 1)
				throw new TemplateEditError(
					"Hasil penciptaan belum dapat disahkan. Semak pustaka MailerSend dan cuba semak status semula.",
				);
			templateId = matches[0].id;
		}

		// Store the ID before renaming so a lost PUT response can be retried safely.
		await tx
			.update(drafts)
			.set({ pendingCreation: { ...pending, templateId } })
			.where(eq(drafts.id, draft.id));
		return { templateId };
	});
	if (!creation.templateId) throw creation.error;

	return serialized(async (tx) => {
		const draft = await findDraft(tx, reference);
		const pending = draft?.pendingCreation;
		if (!draft || !pending || pending.marker !== prepared.marker) {
			throw new TemplateEditError(
				"Status penerbitan telah berubah. Muat semula templat.",
			);
		}
		const templateId = creation.templateId;
		await updateProviderTemplate(templateId, {
			name: draft.name,
			html: draft.html,
			text: draft.plainText,
		});
		const current = (await activeAssignments(tx)).find(
			(row) => row.event === draft.event,
		);
		return finishPublish(
			tx,
			draft,
			templateId,
			actor,
			assignmentVersion(current) === pending.expectedAssignment,
		);
	});
}
