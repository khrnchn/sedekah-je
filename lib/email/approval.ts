import { env } from "@/env";
import type { ApprovalSendResult } from "./approval-result";
import { sendInstitutionTemplate } from "./institution-template";

/**
 * Sends an institution approval email to the submitter via MailerSend template.
 * Missing configuration is an explicit failure; acceptance requires a message ID.
 */
export async function sendInstitutionApprovalEmail(params: {
	recipientEmail: string;
	recipientName: string | null;
	approveLink: string;
	city: string;
	state: string;
	category: string;
	institutionName: string;
}): Promise<ApprovalSendResult> {
	const apiKey = env.MAILERSEND_API_KEY;
	const templateId = env.MAILERSEND_APPROVAL_TEMPLATE_ID;

	if (!apiKey || !templateId) {
		return {
			ok: false,
			certainty: "rejected",
			error:
				"Approval email is not configured. Set the MailerSend API key and approval template before retrying.",
		};
	}

	return sendInstitutionTemplate({
		apiKey,
		templateId,
		recipientEmail: params.recipientEmail,
		recipientName: params.recipientName,
		subject: "Submission anda telah diluluskan – SedekahJe",
		personalization: {
			city: params.city,
			state: params.state,
			category: params.category,
			approveLink: params.approveLink,
			institutionName: params.institutionName,
		},
	});
}
