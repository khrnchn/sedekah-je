"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { bankAccounts } from "@/db/schema";
import { requireAdminSession } from "@/lib/auth-helpers";
import { sendBankAccountApprovalEmail } from "@/lib/email/bank-account-approval";
import { approvePendingBankAccount } from "@/lib/features/bank-account/review";
import { bankAccountReviewSchema } from "@/lib/features/bank-account/validations";

export type BankAccountReviewState =
	| { status: "idle" }
	| { status: "success" }
	| { status: "error"; message: string };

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

function revalidateBankAccounts() {
	revalidateTag("bank-accounts", "max");
	revalidateTag("institutions", "max");
	revalidatePath("/admin/bank-accounts");
}

export async function approveBankAccount(
	_prev: BankAccountReviewState,
	formData: FormData,
): Promise<BankAccountReviewState> {
	try {
		const { session } = await requireAdminSession();

		const parsed = bankAccountReviewSchema.safeParse({
			id: formData.get("id"),
			bankId: formData.get("bankId"),
			accountNumber: formData.get("accountNumber"),
			accountHolder: formData.get("accountHolder"),
			purpose: formData.get("purpose"),
			adminNotes: formData.get("adminNotes"),
		});

		if (!parsed.success) {
			return { status: "error", message: "Sila semak maklumat yang diisi." };
		}

		const updated = await approvePendingBankAccount(
			parsed.data,
			session.user.id,
		);

		if (!updated) {
			return {
				status: "error",
				message: "Rekod ini sudah disemak oleh admin lain.",
			};
		}

		if (updated.queued) {
			after(async () => {
				try {
					await sendBankAccountApprovalEmail(updated.id, { status: "pending" });
				} catch {
					console.error("[bank account email] Processing failed", {
						bankAccountId: updated.id,
					});
				}
			});
		}
		revalidateBankAccounts();
		return { status: "success" };
	} catch (error) {
		if (isUniqueViolation(error)) {
			return {
				status: "error",
				message: "Akaun yang sama sudah diluluskan untuk institusi ini.",
			};
		}
		console.error("Error approving bank account:", error);
		return { status: "error", message: "Gagal meluluskan akaun bank." };
	}
}

export async function rejectBankAccount(
	_prev: BankAccountReviewState,
	formData: FormData,
): Promise<BankAccountReviewState> {
	try {
		const { session } = await requireAdminSession();
		const id = Number(formData.get("id"));
		const adminNotes = formData.get("adminNotes");

		if (!Number.isInteger(id) || id <= 0) {
			return { status: "error", message: "Rekod tidak sah." };
		}

		const updated = await db
			.update(bankAccounts)
			.set({
				status: "rejected",
				adminNotes:
					typeof adminNotes === "string" && adminNotes.trim()
						? adminNotes.trim()
						: null,
				reviewedBy: session.user.id,
				reviewedAt: new Date(),
				updatedAt: new Date(),
			})
			.where(
				and(
					eq(bankAccounts.id, id),
					inArray(bankAccounts.status, ["pending", "approved"]),
				),
			)
			.returning({ id: bankAccounts.id });

		if (!updated.length) {
			return {
				status: "error",
				message: "Rekod ini sudah disemak oleh admin lain.",
			};
		}

		revalidateBankAccounts();
		return { status: "success" };
	} catch (error) {
		console.error("Error rejecting bank account:", error);
		return { status: "error", message: "Gagal menolak akaun bank." };
	}
}

export async function retryBankAccountApprovalEmail(
	_prev: BankAccountReviewState,
	formData: FormData,
): Promise<BankAccountReviewState> {
	try {
		await requireAdminSession();
		const id = Number(formData.get("id"));
		const token = z.uuid().safeParse(formData.get("attemptToken"));
		if (!Number.isSafeInteger(id) || id <= 0 || !token.success)
			return { status: "error", message: "Rekod tidak sah." };
		const result = await sendBankAccountApprovalEmail(id, {
			status: "failed",
			token: token.data,
		});
		revalidatePath("/admin/bank-accounts");
		if (!result)
			return {
				status: "error",
				message: "Hanya penghantaran yang disahkan gagal boleh dicuba semula.",
			};
		return result.ok
			? { status: "success" }
			: { status: "error", message: result.error };
	} catch {
		return {
			status: "error",
			message: "Status penghantaran tidak dapat disahkan.",
		};
	}
}
