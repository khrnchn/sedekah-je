"use server";

import { headers } from "next/headers";
import { auth } from "@/auth";
import { env } from "@/env";
import {
	requestVerification,
	verifyApplication,
} from "@/lib/features/partners/onboarding";
import {
	confirmPartnerApplication,
	consumePartnerRate,
	discardPartnerChallenge,
	stagePartnerApplication,
} from "@/lib/features/partners/store";

async function sendVerification(email: string, code: string) {
	const response = await fetch("https://api.mailersend.com/v1/email", {
		method: "POST",
		headers: {
			Authorization: `Bearer ${env.MAILERSEND_API_KEY}`,
			"Content-Type": "application/json",
		},
		body: JSON.stringify({
			from: {
				email: env.MAILERSEND_FROM_EMAIL,
				name: env.MAILERSEND_FROM_NAME ?? "Sedekah.je",
			},
			to: [{ email }],
			subject: "Verify your Sedekah.je partner application",
			text: `Enter this verification code on the partner application page: ${code}\n\nThe code expires after 30 minutes. If you did not apply, you can ignore this email.`,
		}),
		signal: AbortSignal.timeout(10_000),
	});
	if (response.ok) return "accepted";
	if (
		response.status >= 400 &&
		response.status < 500 &&
		response.status !== 408
	)
		return "rejected";
	throw new Error("Verification delivery could not be confirmed");
}

export async function submitPartnerApplication(
	_previous: string,
	form: FormData,
) {
	try {
		const session = await auth.api.getSession({ headers: await headers() });
		if (!session) return "sign-in-required";
		const userId = session.user.id;
		if (!env.MAILERSEND_API_KEY || !env.MAILERSEND_FROM_EMAIL)
			return "unavailable";

		return await requestVerification(
			{ ...Object.fromEntries(form), scopes: form.getAll("scopes") },
			{
				stage: (input, digest) =>
					stagePartnerApplication(userId, input, digest),
				send: sendVerification,
				discard: discardPartnerChallenge,
			},
		);
	} catch {
		return "unavailable";
	}
}

export async function verifyPartnerApplication(
	_previous: string,
	form: FormData,
) {
	try {
		const session = await auth.api.getSession({ headers: await headers() });
		if (!session) return "sign-in-required";
		const userId = session.user.id;
		if (!(await consumePartnerRate(`verify:user:${userId}`, 10)))
			return "limited";

		return (await verifyApplication(form.get("code"), (digest) =>
			confirmPartnerApplication(userId, digest),
		))
			? "verified"
			: "invalid-code";
	} catch {
		return "unavailable";
	}
}
