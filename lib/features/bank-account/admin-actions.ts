"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import { db } from "@/db";
import { bankAccounts } from "@/db/schema";
import { requireAdminSession } from "@/lib/auth-helpers";
import { bankAccountReviewSchema } from "./validations";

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

		const input = parsed.data;
		const updated = await db
			.update(bankAccounts)
			.set({
				bankId: input.bankId,
				accountNumber: input.accountNumber,
				accountHolder: input.accountHolder,
				purpose: input.purpose ?? null,
				adminNotes: input.adminNotes || null,
				status: "approved",
				reviewedBy: session.user.id,
				reviewedAt: new Date(),
				updatedAt: new Date(),
			})
			.where(
				and(eq(bankAccounts.id, input.id), eq(bankAccounts.status, "pending")),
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
