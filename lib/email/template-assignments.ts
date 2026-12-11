import { eq } from "drizzle-orm";
import { db } from "@/db";
import { emailTemplateAssignments } from "@/db/email_templates";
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
