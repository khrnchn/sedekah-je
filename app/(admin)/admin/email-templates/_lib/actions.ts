"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { emailTemplateDrafts } from "@/db/email_templates";
import { AdminAuthError, requireAdminSession } from "@/lib/auth-helpers";
import { TemplateProviderError } from "@/lib/email/mailersend-templates";
import {
	emailEvents,
	mailerSendTemplateBodyLimit,
} from "@/lib/email/template-content";
import {
	publishTemplate,
	saveTemplateDraft,
	TemplateEditError,
} from "@/lib/email/template-management";

const path = "/admin/email-templates";
const referenceSchema = z.object({
	id: z.uuid().nullable(),
	templateId: z
		.string()
		.regex(/^[\w-]{1,255}$/)
		.nullable(),
	revision: z.coerce.number().int().min(0),
});
const templateBody = z
	.string()
	.max(mailerSendTemplateBodyLimit)
	.refine(
		(value) => Buffer.byteLength(value, "utf8") <= mailerSendTemplateBodyLimit,
	);
const contentSchema = z.object({
	name: z.string().trim().min(1).max(50),
	subject: z
		.string()
		.trim()
		.max(255)
		.refine((value) => !/[\r\n]/.test(value)),
	html: templateBody,
	plainText: templateBody,
	event: z.enum(emailEvents).nullable(),
});
const operationSchema = z.enum([
	"save",
	"publish",
	"copy",
	"reconcile",
	"release",
	"assign",
]);

export type EditorState = {
	status: "idle" | "error" | "success";
	message?: string;
	revision?: number;
	origin?: "api" | "dashboard" | null;
	pendingPublish?: "create" | "update" | null;
	templateId?: string | null;
};

export async function editEmailTemplate(
	_previous: EditorState,
	form: FormData,
): Promise<EditorState> {
	const parsed = referenceSchema.safeParse({
		id: form.get("id"),
		templateId: form.get("templateId"),
		revision: form.get("revision"),
	});
	const operation = operationSchema.safeParse(form.get("operation"));
	let createdDraft: string | undefined;
	try {
		const { session } = await requireAdminSession();
		if (!parsed.success || !operation.success)
			return { status: "error", message: "Permintaan tidak sah." };
		const reference = {
			id: parsed.data.id ?? undefined,
			templateId: parsed.data.templateId ?? undefined,
			revision: parsed.data.revision,
		};
		if (operation.data === "save") {
			const content = contentSchema.safeParse({
				name: form.get("name"),
				subject: form.get("subject"),
				html: form.get("html"),
				plainText: form.get("plainText"),
				event: form.get("event") || null,
			});
			if (!content.success)
				return {
					status: "error",
					message: "Semak nama, subjek, kandungan HTML dan teks biasa.",
				};
			const saved = await saveTemplateDraft(reference, content.data);
			revalidatePath(path);
			if (reference.id)
				return {
					status: "success",
					message: "Draf disimpan.",
					revision: saved.revision,
				};
			createdDraft = saved.id;
		} else {
			if (!reference.id)
				return { status: "error", message: "Simpan draf dahulu." };
			const result = await publishTemplate(
				{ id: reference.id, revision: reference.revision },
				operation.data,
				session.user.id,
			);
			revalidatePath(path);
			const needsCopy = "needsCopy" in result && result.needsCopy;
			const released = "releasedDraft" in result && result.releasedDraft;
			return {
				status: needsCopy ? "error" : "success",
				message: released
					? "Tiada salinan ditemui di MailerSend. Draf boleh disunting semula."
					: needsCopy
						? "Templat ini perlu diterbitkan sebagai salinan."
						: result.assignmentChanged
							? "Templat diterbitkan ke pustaka. Penetapan peristiwa telah berubah semasa penerbitan."
							: operation.data === "assign"
								? "Templat ditetapkan kepada peristiwa."
								: "Templat diterbitkan.",
				revision: result.draft.revision,
				origin: result.draft.origin,
				pendingPublish: null,
				templateId: result.draft.templateId,
			};
		}
	} catch (error) {
		if (error instanceof AdminAuthError)
			return { status: "error", message: "Akses admin diperlukan." };
		const [draft] =
			parsed.success && parsed.data.id
				? await db
						.select({
							pendingCreation: emailTemplateDrafts.pendingCreation,
							pendingUpdate: emailTemplateDrafts.pendingUpdate,
							revision: emailTemplateDrafts.revision,
						})
						.from(emailTemplateDrafts)
						.where(eq(emailTemplateDrafts.id, parsed.data.id))
						.catch(() => [])
				: [];
		return {
			status: "error",
			message:
				error instanceof TemplateEditError ||
				error instanceof TemplateProviderError
					? error.message
					: "Perubahan tidak dapat disahkan. Muat semula templat untuk menyemak status.",
			pendingPublish:
				parsed.success && draft?.revision === parsed.data.revision
					? draft?.pendingUpdate
						? "update"
						: draft?.pendingCreation
							? "create"
							: null
					: undefined,
		};
	}
	if (createdDraft) redirect(`${path}?draft=${createdDraft}`);
	return { status: "error", message: "Draf tidak dapat disimpan." };
}
