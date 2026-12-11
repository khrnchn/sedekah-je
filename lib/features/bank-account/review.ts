import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { bankAccountApprovalEmails, bankAccounts } from "@/db/schema";
import type { BankAccountReviewInput } from "@/lib/features/bank-account/validations";

export async function approvePendingBankAccount(
	input: BankAccountReviewInput,
	reviewerId: string,
) {
	return db.transaction(async (tx) => {
		const [account] = await tx
			.update(bankAccounts)
			.set({
				bankId: input.bankId,
				accountNumber: input.accountNumber,
				accountHolder: input.accountHolder,
				purpose: input.purpose ?? null,
				adminNotes: input.adminNotes || null,
				status: "approved",
				reviewedBy: reviewerId,
				reviewedAt: new Date(),
				updatedAt: new Date(),
			})
			.where(
				and(eq(bankAccounts.id, input.id), eq(bankAccounts.status, "pending")),
			)
			.returning({
				id: bankAccounts.id,
				submittedBy: bankAccounts.submittedBy,
			});
		if (!account) return null;
		const queued = account.submittedBy
			? await tx
					.insert(bankAccountApprovalEmails)
					.values({ bankAccountId: account.id })
					.onConflictDoNothing()
					.returning({ id: bankAccountApprovalEmails.bankAccountId })
			: [];
		return { queued: queued.length > 0, id: account.id };
	});
}
