import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
	emailTemplateAssignments,
	emailTemplateDrafts,
} from "@/db/email_templates";
import { env } from "@/env";
import {
	type EmailEvent,
	emailEventDetails,
} from "@/lib/email/template-content";

export function defaultTemplateAssignment(event: EmailEvent) {
	const templateIds: Record<EmailEvent, string | undefined> = {
		institution_received: env.MAILERSEND_SUBMISSION_RECEIPT_TEMPLATE_ID,
		institution_approved: env.MAILERSEND_APPROVAL_TEMPLATE_ID,
		institution_rejected: env.MAILERSEND_REJECTION_TEMPLATE_ID,
		bank_account_approved:
			env.MAILERSEND_BANK_ACCOUNT_APPROVAL_TEMPLATE_ID ?? "pr9084zz5p84w63d",
	};
	return {
		templateId: templateIds[event],
		subject: emailEventDetails[event].subject,
	};
}

type AssignmentReader = Pick<typeof db, "select">;

export async function resolveTemplateAssignment(
	event: EmailEvent,
	reader: AssignmentReader = db,
) {
	const [assignment] = await reader
		.select()
		.from(emailTemplateAssignments)
		.where(eq(emailTemplateAssignments.event, event));
	return assignment ?? defaultTemplateAssignment(event);
}

// Publishing takes the exclusive lock. Sends hold the shared lock until MailerSend replies.
export type TemplateTransaction = Parameters<
	Parameters<typeof db.transaction>[0]
>[0];

export function lockTemplatePublishing(
	tx: TemplateTransaction,
	mode: "publish" | "send",
) {
	return tx.execute(
		mode === "publish"
			? sql`select pg_advisory_xact_lock(680412, 1)`
			: sql`select pg_advisory_xact_lock_shared(680412, 1)`,
	);
}

export async function resolveTemplateDelivery(
	event: EmailEvent,
	tx: TemplateTransaction,
) {
	await lockTemplatePublishing(tx, "send");
	const assignment = await resolveTemplateAssignment(event, tx);
	const [draft] = assignment.templateId
		? await tx
				.select({ pendingUpdate: emailTemplateDrafts.pendingUpdate })
				.from(emailTemplateDrafts)
				.where(eq(emailTemplateDrafts.templateId, assignment.templateId))
		: [];
	return { ...assignment, fallback: draft?.pendingUpdate };
}
