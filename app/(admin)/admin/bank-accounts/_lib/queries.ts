import { and, count, desc, eq, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import type { BankAccountStatus } from "@/db/bank_accounts";
import {
	bankAccountApprovalEmails,
	bankAccounts,
	institutions,
	users,
} from "@/db/schema";
import { requireAdminSession } from "@/lib/auth-helpers";
import type { ApprovalEmailStatus } from "@/lib/email/approval-status";
import { unstable_cache } from "@/lib/unstable-cache";

const getPendingBankAccountsCountInternal = unstable_cache(
	async () => {
		const result = await db
			.select({ count: count() })
			.from(bankAccounts)
			.where(eq(bankAccounts.status, "pending"));

		return result[0]?.count || 0;
	},
	["pending-bank-accounts-count"],
	{
		revalidate: 60,
		tags: ["bank-accounts"],
	},
);

export async function getPendingBankAccountsCount() {
	await requireAdminSession();
	return getPendingBankAccountsCountInternal();
}

export async function getInstitutionBankAccountsForAdmin(
	institutionId: number,
) {
	await requireAdminSession();

	return db
		.select({
			id: bankAccounts.id,
			bankId: bankAccounts.bankId,
			accountNumber: bankAccounts.accountNumber,
			accountHolder: bankAccounts.accountHolder,
			purpose: bankAccounts.purpose,
			status: bankAccounts.status,
		})
		.from(bankAccounts)
		.where(eq(bankAccounts.institutionId, institutionId))
		.orderBy(
			sql`case ${bankAccounts.status} when 'approved' then 0 when 'pending' then 1 else 2 end`,
			desc(bankAccounts.createdAt),
			desc(bankAccounts.id),
		);
}

export type BankAccountRow = {
	id: number;
	institutionId: number;
	institutionName: string;
	institutionSlug: string;
	institutionCategory: string;
	bankId: string;
	accountNumber: string;
	accountHolder: string;
	purpose: string | null;
	status: BankAccountStatus;
	submitterName: string | null;
	submitterEmail: string | null;
	evidenceUrl: string | null;
	evidenceImage: string | null;
	adminNotes: string | null;
	approvedForInstitution: number;
	sameNumberElsewhere: number;
	createdAt: Date;
	reviewedAt: Date | null;
	emailStatus: ApprovalEmailStatus | null;
	emailAttemptToken: string | null;
};

export const BANK_ACCOUNTS_PAGE_SIZE = 50;

export async function getBankAccounts(
	status: BankAccountStatus,
	beforeId?: number,
) {
	await requireAdminSession();

	const conditions = [eq(bankAccounts.status, status)];
	if (beforeId) {
		conditions.push(lt(bankAccounts.id, beforeId));
	}

	return db
		.select({
			id: bankAccounts.id,
			institutionId: bankAccounts.institutionId,
			institutionName: institutions.name,
			institutionSlug: institutions.slug,
			institutionCategory: institutions.category,
			bankId: bankAccounts.bankId,
			accountNumber: bankAccounts.accountNumber,
			accountHolder: bankAccounts.accountHolder,
			purpose: bankAccounts.purpose,
			status: bankAccounts.status,
			submitterName: users.name,
			submitterEmail: users.email,
			evidenceUrl: bankAccounts.evidenceUrl,
			evidenceImage: bankAccounts.evidenceImage,
			adminNotes: bankAccounts.adminNotes,
			approvedForInstitution: sql<number>`(
				select count(*) from ${bankAccounts} as approved
				where approved.institution_id = ${bankAccounts.institutionId}
				and approved.status = 'approved'
				and approved.id <> ${bankAccounts.id}
			)`.mapWith(Number),
			sameNumberElsewhere: sql<number>`(
				select count(*) from ${bankAccounts} as same_number
				where same_number.account_number = ${bankAccounts.accountNumber}
				and same_number.institution_id <> ${bankAccounts.institutionId}
				and same_number.status <> 'rejected'
			)`.mapWith(Number),
			createdAt: bankAccounts.createdAt,
			reviewedAt: bankAccounts.reviewedAt,
			emailAttemptToken: bankAccountApprovalEmails.attemptToken,
			emailStatus: sql<ApprovalEmailStatus | null>`case
				when ${bankAccountApprovalEmails.status} = 'sending'
					and ${bankAccountApprovalEmails.attemptedAt} < now() - interval '2 minutes' then 'unknown'
				when ${bankAccountApprovalEmails.status} = 'sending' then 'pending'
				else ${bankAccountApprovalEmails.status} end`,
		})
		.from(bankAccounts)
		.innerJoin(institutions, eq(bankAccounts.institutionId, institutions.id))
		.leftJoin(users, eq(bankAccounts.submittedBy, users.id))
		.leftJoin(
			bankAccountApprovalEmails,
			eq(bankAccountApprovalEmails.bankAccountId, bankAccounts.id),
		)
		.where(and(...conditions))
		.orderBy(desc(bankAccounts.id))
		.limit(BANK_ACCOUNTS_PAGE_SIZE);
}

export async function getBankAccountStatusCounts(): Promise<
	Record<BankAccountStatus, number>
> {
	await requireAdminSession();

	const rows = await db
		.select({ status: bankAccounts.status, count: count() })
		.from(bankAccounts)
		.groupBy(bankAccounts.status);

	const counts: Record<BankAccountStatus, number> = {
		pending: 0,
		approved: 0,
		rejected: 0,
	};

	for (const row of rows) {
		counts[row.status] = row.count;
	}

	return counts;
}
