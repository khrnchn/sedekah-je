"use server";

import { and, count, eq, gte, ne } from "drizzle-orm";
import { revalidateTag } from "next/cache";
import { headers } from "next/headers";
import { auth } from "@/auth";
import { db } from "@/db";
import { bankAccounts, institutions } from "@/db/schema";
import { getBank } from "@/lib/banks";
import { r2Storage } from "@/lib/integrations/r2-client";
import { logBankAccountSubmission } from "@/lib/integrations/telegram";
import { bankAccountSubmissionSchema } from "./validations";

export type SubmitBankAccountState =
	| { status: "idle" }
	| { status: "success"; message: string }
	| {
			status: "error";
			message: string;
			fieldErrors?: Record<string, string[]>;
	  };

const DAILY_SUBMISSION_LIMIT = 3;
const DUPLICATE_MESSAGE =
	"Akaun ini sudah dihantar atau sudah dipaparkan untuk institusi ini.";

function isUniqueViolation(error: unknown): boolean {
	if (typeof error !== "object" || error === null) return false;
	if ("code" in error && error.code === "23505") return true;
	const cause = (error as { cause?: unknown }).cause;
	return (
		typeof cause === "object" &&
		cause !== null &&
		"code" in cause &&
		cause.code === "23505"
	);
}

export async function submitBankAccount(
	_prev: SubmitBankAccountState,
	formData: FormData,
): Promise<SubmitBankAccountState> {
	try {
		const session = await auth.api.getSession({ headers: await headers() });
		if (!session?.user) {
			return {
				status: "error",
				message: "Sila log masuk untuk menghantar maklumat akaun bank.",
			};
		}

		const parsed = bankAccountSubmissionSchema.safeParse({
			institutionId: formData.get("institutionId"),
			bankId: formData.get("bankId"),
			accountNumber: formData.get("accountNumber"),
			accountHolder: formData.get("accountHolder"),
			purpose: formData.get("purpose"),
			evidenceUrl: formData.get("evidenceUrl"),
			evidenceImage: formData.get("evidenceImage"),
			website: formData.get("website"),
		});

		if (!parsed.success) {
			return {
				status: "error",
				message: "Sila semak maklumat yang diisi.",
				fieldErrors: parsed.error.flatten().fieldErrors,
			};
		}

		const input = parsed.data;

		// Honeypot: answer as if it worked so bots learn nothing.
		if (input.website) {
			return {
				status: "success",
				message:
					"Terima kasih! Maklumat akaun bank dihantar untuk semakan admin.",
			};
		}

		if (session.user.role !== "admin") {
			const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
			const [{ value }] = await db
				.select({ value: count() })
				.from(bankAccounts)
				.where(
					and(
						eq(bankAccounts.submittedBy, session.user.id),
						gte(bankAccounts.createdAt, oneDayAgo),
					),
				);

			if (value >= DAILY_SUBMISSION_LIMIT) {
				return {
					status: "error",
					message:
						"Anda telah mencapai had 3 penghantaran sehari. Sila cuba lagi esok.",
				};
			}
		}

		const [institution] = await db
			.select({ id: institutions.id, name: institutions.name })
			.from(institutions)
			.where(
				and(
					eq(institutions.id, input.institutionId),
					eq(institutions.status, "approved"),
				),
			)
			.limit(1);

		if (!institution) {
			return { status: "error", message: "Institusi tidak dijumpai." };
		}

		const [duplicate] = await db
			.select({ id: bankAccounts.id })
			.from(bankAccounts)
			.where(
				and(
					eq(bankAccounts.institutionId, input.institutionId),
					eq(bankAccounts.bankId, input.bankId),
					eq(bankAccounts.accountNumber, input.accountNumber),
					ne(bankAccounts.status, "rejected"),
				),
			)
			.limit(1);

		if (duplicate) {
			return { status: "error", message: DUPLICATE_MESSAGE };
		}

		const evidenceImage = input.evidenceImage
			? await r2Storage.uploadFile(
					Buffer.from(await input.evidenceImage.arrayBuffer()),
				)
			: null;

		try {
			await db.insert(bankAccounts).values({
				institutionId: input.institutionId,
				bankId: input.bankId,
				accountNumber: input.accountNumber,
				accountHolder: input.accountHolder,
				purpose: input.purpose ?? null,
				evidenceUrl: input.evidenceUrl ?? null,
				evidenceImage,
				status: "pending",
				submittedBy: session.user.id,
			});
		} catch (error) {
			if (isUniqueViolation(error)) {
				if (evidenceImage) {
					await r2Storage.deleteFile(evidenceImage).catch(() => {});
				}
				return { status: "error", message: DUPLICATE_MESSAGE };
			}
			throw error;
		}

		try {
			await logBankAccountSubmission({
				institutionName: institution.name,
				bankName: getBank(input.bankId)?.name ?? input.bankId,
				accountNumber: input.accountNumber,
				accountHolder: input.accountHolder,
				purpose: input.purpose,
				submitterName: session.user.name || session.user.email || "Pengguna",
				submitterEmail: session.user.email,
				evidenceUrl: input.evidenceUrl,
				evidenceImage: evidenceImage ?? undefined,
			});
		} catch (error) {
			console.error("Failed to log bank account submission:", error);
		}

		revalidateTag("bank-accounts", "max");

		return {
			status: "success",
			message:
				"Terima kasih! Maklumat akaun bank dihantar untuk semakan admin.",
		};
	} catch (error) {
		console.error("Error submitting bank account:", error);
		return {
			status: "error",
			message: "Gagal menghantar maklumat akaun bank. Sila cuba lagi.",
		};
	}
}
