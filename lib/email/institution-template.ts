import { env } from "@/env";
import {
	type ApprovalSendResult,
	approvalSendError,
	approvalSendResponse,
} from "@/lib/email/approval-result";
import { resolveTemplateAssignment } from "@/lib/email/template-assignments";
import type { EmailEvent } from "@/lib/email/template-content";

export async function sendEventTemplate(
	params: {
		event: EmailEvent;
		recipientEmail: string;
		recipientName: string | null;
		personalization: Record<string, string>;
	},
	reader?: Parameters<typeof resolveTemplateAssignment>[1],
): Promise<ApprovalSendResult> {
	const apiKey = env.MAILERSEND_API_KEY;
	if (!apiKey)
		return {
			ok: false,
			certainty: "rejected",
			error: "The MailerSend API key is not configured.",
		};

	let assignment: Awaited<ReturnType<typeof resolveTemplateAssignment>>;
	try {
		assignment = await resolveTemplateAssignment(params.event, reader);
	} catch {
		return {
			ok: false,
			certainty: "rejected",
			error: "The active email template could not be loaded.",
		};
	}
	if (!assignment.templateId)
		return {
			ok: false,
			certainty: "rejected",
			error: "No template is assigned to this email event.",
		};

	const sender = {
		email: env.MAILERSEND_FROM_EMAIL ?? "noreply@mail.sedekah.je",
		name: env.MAILERSEND_FROM_NAME ?? "SedekahJe",
	};
	const name = params.recipientName ?? "Pengguna";
	try {
		const response = await fetch("https://api.mailersend.com/v1/email", {
			method: "POST",
			headers: {
				Authorization: `Bearer ${apiKey}`,
				"Content-Type": "application/json",
				Accept: "application/json",
			},
			body: JSON.stringify({
				from: sender,
				to: [{ email: params.recipientEmail, name }],
				reply_to: sender,
				subject: assignment.subject,
				template_id: assignment.templateId,
				personalization: [
					{
						email: params.recipientEmail,
						data: { ...params.personalization, name },
					},
				],
			}),
			redirect: "error",
			signal: AbortSignal.timeout(10_000),
		});
		return approvalSendResponse({
			statusCode: response.status,
			headers: Object.fromEntries(response.headers),
			body: await response.json().catch(() => null),
		});
	} catch (error) {
		return approvalSendError(error);
	}
}
