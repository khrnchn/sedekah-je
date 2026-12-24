"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdminSession } from "@/lib/auth-helpers";
import type { CredentialResult } from "@/lib/features/partners/credential-reveal";
import { createCredential } from "@/lib/features/partners/credentials";
import { isPartnerScopeSet } from "@/lib/features/partners/scopes";
import {
	changePartnerCredential,
	decidePartnerApplication,
} from "@/lib/features/partners/store";
import { updatePartnerWebhook } from "@/lib/features/partners/webhook-admin";
import { schedulePartnerWebhooks } from "@/lib/features/partners/webhook-after";
import { resendPartnerWebhook } from "@/lib/features/partners/webhook-delivery";

export async function reviewPartnerApplication(
	_previous: string,
	form: FormData,
) {
	const { session } = await requireAdminSession();
	const input = z
		.object({
			id: z.uuid(),
			decision: z.enum(["approved", "rejected"]),
			reason: z.string().trim().max(500),
		})
		.safeParse(Object.fromEntries(form));
	if (
		!input.success ||
		(input.data.decision === "rejected" && !input.data.reason)
	)
		return "Enter a reason to reject an application.";
	const { id, decision, reason } = input.data;
	const grants = form.getAll("approvedScopes");
	if (decision === "approved" && !isPartnerScopeSet(grants))
		return "Select at least one requested scope to approve.";
	try {
		if (
			!(await decidePartnerApplication(
				session.user.id,
				id,
				decision,
				reason,
				grants,
			))
		)
			return "The application is no longer pending or has different requested scopes.";
	} catch {
		return "The decision could not be saved. Try again.";
	}
	revalidatePath("/admin/partners");
	return decision === "approved"
		? "Application approved."
		: "Application rejected.";
}

export async function managePartnerCredential(
	form: FormData,
): Promise<CredentialResult> {
	const { session } = await requireAdminSession();
	const input = z
		.object({
			partnerId: z.uuid(),
			event: z.enum(["issued", "rotated", "revoked"]),
			credentialId: z.uuid().optional(),
		})
		.safeParse(Object.fromEntries(form));
	if (!input.success) return { message: "Invalid credential request." };

	const { partnerId, event, credentialId } = input.data;
	const credential =
		event === "revoked"
			? null
			: createCredential(form.getAll("scopes"), form.get("days"), new Date());
	if (event !== "issued" && !credentialId)
		return { message: "Choose a current credential." };
	if (event !== "revoked" && !credential)
		return {
			message: "Use the approved scopes and enter an expiry of 1 to 365 days.",
		};
	try {
		const updated =
			event === "revoked"
				? await changePartnerCredential(session.user.id, partnerId, {
						event,
						credentialId: credentialId!,
					})
				: event === "rotated"
					? await changePartnerCredential(session.user.id, partnerId, {
							event,
							credentialId: credentialId!,
							credential: credential!,
						})
					: await changePartnerCredential(session.user.id, partnerId, {
							event,
							credential: credential!,
						});
		if (!updated)
			return { message: "Credential state changed. Refresh and try again." };
	} catch {
		return { message: "The credential could not be changed. Try again." };
	}
	revalidatePath("/admin/partners");
	return credential
		? {
				message: "Copy this key now. It is shown only once.",
				token: credential.token,
			}
		: { message: "Credential revoked and webhook deliveries stopped." };
}

export async function managePartnerWebhook(
	form: FormData,
): Promise<CredentialResult> {
	const { session } = await requireAdminSession();
	const input = z
		.object({
			partnerId: z.uuid(),
			endpointId: z.uuid().optional(),
			event: z.enum(["save", "clear", "rotate"]),
			url: z.string().trim().max(2048),
		})
		.safeParse(Object.fromEntries(form));
	if (!input.success) return { message: "Invalid webhook request." };

	try {
		const result = await updatePartnerWebhook(session.user.id, input.data);
		revalidatePath("/admin/partners");
		return result;
	} catch {
		return { message: "Webhook settings could not be saved. Try again." };
	}
}

export async function resendWebhookDelivery(_previous: string, form: FormData) {
	await requireAdminSession();
	const input = z
		.object({ partnerId: z.uuid(), eventId: z.uuid() })
		.safeParse(Object.fromEntries(form));
	if (!input.success) return "Invalid webhook delivery.";
	if (!/^[0-9a-fA-F]{64}$/.test(process.env.PARTNER_WEBHOOK_MASTER_KEY ?? ""))
		return "Webhook signing is unavailable.";
	try {
		if (!(await resendPartnerWebhook(input.data.partnerId, input.data.eventId)))
			return "Resending requires an active submissions:create key and a finished event for the current URL.";
		schedulePartnerWebhooks({ eventId: input.data.eventId, limit: 1 });
		revalidatePath("/admin/partners");
		return "Resend queued.";
	} catch {
		return "The resend could not be queued. Try again.";
	}
}
