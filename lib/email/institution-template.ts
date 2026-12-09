import { EmailParams, MailerSend, Recipient, Sender } from "mailersend";
import { env } from "@/env";
import {
	type ApprovalSendResult,
	approvalSendError,
	approvalSendResponse,
} from "./approval-result";

export async function sendInstitutionTemplate(params: {
	apiKey: string;
	templateId: string;
	recipientEmail: string;
	recipientName: string | null;
	subject: string;
	personalization: Record<string, string>;
}): Promise<ApprovalSendResult> {
	try {
		const mailerSend = new MailerSend({ apiKey: params.apiKey });
		const sender = new Sender(
			env.MAILERSEND_FROM_EMAIL ?? "noreply@mail.sedekah.je",
			env.MAILERSEND_FROM_NAME ?? "SedekahJe",
		);
		const name = params.recipientName ?? "Pengguna";
		const email = new EmailParams()
			.setFrom(sender)
			.setTo([new Recipient(params.recipientEmail, name)])
			.setReplyTo(sender)
			.setSubject(params.subject)
			.setTemplateId(params.templateId)
			.setPersonalization([
				{
					email: params.recipientEmail,
					data: { ...params.personalization, name },
				},
			]);
		return approvalSendResponse(await mailerSend.email.send(email));
	} catch (error) {
		return approvalSendError(error);
	}
}
