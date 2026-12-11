import type { ApprovalSendResult } from "./approval-result";
import { sendEventTemplate } from "./institution-template";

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
	return sendEventTemplate({
		event: "institution_approved",
		recipientEmail: params.recipientEmail,
		recipientName: params.recipientName,
		personalization: {
			city: params.city,
			state: params.state,
			category: params.category,
			approveLink: params.approveLink,
			institutionName: params.institutionName,
		},
	});
}
