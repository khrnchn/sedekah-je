import { db } from "@/db";
import { env } from "@/env";
import {
	type ApprovalSendResult,
	approvalSendError,
	approvalSendResponse,
} from "@/lib/email/approval-result";
import {
	resolveTemplateDelivery,
	type TemplateTransaction,
} from "@/lib/email/template-assignments";
import type { EmailEvent } from "@/lib/email/template-content";

export async function sendEventTemplate(
	params: {
		event: EmailEvent;
		recipientEmail: string;
		recipientName: string | null;
		personalization: Record<string, string>;
	},
	transaction?: TemplateTransaction,
): Promise<ApprovalSendResult> {
	const apiKey = env.MAILERSEND_API_KEY;
	if (!apiKey)
		return {
			ok: false,
			certainty: "rejected",
			error: "The MailerSend API key is not configured.",
		};

	const send = async (tx: TemplateTransaction): Promise<ApprovalSendResult> => {
		let assignment: Awaited<ReturnType<typeof resolveTemplateDelivery>>;
		try {
			assignment = await resolveTemplateDelivery(params.event, tx);
		} catch {
			return {
				ok: false,
				certainty: "rejected",
				error: "The active email template could not be loaded.",
			} as const;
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
					...(assignment.fallback
						? {
								html: assignment.fallback.html ?? undefined,
								text: assignment.fallback.text ?? undefined,
							}
						: { template_id: assignment.templateId }),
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
	};
	try {
		return await (transaction ? send(transaction) : db.transaction(send));
	} catch (error) {
		return approvalSendError(error);
	}
}
