import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";

import { isPartnerScopeSet, type PartnerScope } from "./scopes";
export const verificationCode = /^[A-Za-z0-9_-]{22}$/;

export function digestSecret(value: string) {
	return createHash("sha256").update(value).digest("hex");
}

const applicationSchema = z.object({
	organization: z.string().trim().min(2).max(150),
	app: z.string().trim().min(2).max(150),
	website: z
		.string()
		.trim()
		.max(500)
		.transform((value, ctx) => {
			const url = URL.parse(value);
			if (
				!url ||
				!["https:", "http:"].includes(url.protocol) ||
				url.username ||
				url.password
			) {
				ctx.addIssue({
					code: "custom",
					message: "Enter a public website URL.",
				});
				return z.NEVER;
			}
			url.hash = "";
			return url.href;
		}),
	email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
	useCase: z.string().trim().min(10).max(2000),
	monthlyVolume: z
		.string()
		.regex(/^\d{1,9}$/)
		.transform(Number),
	scopes: z.custom<PartnerScope[]>(isPartnerScopeSet),
});

export type PartnerApplication = z.output<typeof applicationSchema>;

export async function requestVerification(
	fields: unknown,
	dependencies: {
		stage: (
			input: PartnerApplication,
			digest: string,
		) => Promise<"stored" | "duplicate" | "limited">;
		send: (email: string, code: string) => Promise<"accepted" | "rejected">;
		discard: (digest: string) => Promise<void>;
	},
) {
	const result = applicationSchema.safeParse(fields);
	if (!result.success) return "invalid";
	const code = randomBytes(16).toString("base64url");
	const digest = digestSecret(code);
	const status = await dependencies.stage(result.data, digest);
	if (status === "limited") return "limited";
	if (
		status === "stored" &&
		(await dependencies.send(result.data.email, code)) === "rejected"
	) {
		await dependencies.discard(digest);
		return "unavailable";
	}
	return "check-email";
}

export function verifyApplication(
	code: unknown,
	consume: (digest: string) => Promise<boolean>,
) {
	if (typeof code !== "string" || !verificationCode.test(code.trim()))
		return Promise.resolve(false);
	return consume(digestSecret(code.trim()));
}
