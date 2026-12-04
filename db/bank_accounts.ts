import { relations, sql } from "drizzle-orm";
import {
	check,
	index,
	integer,
	pgTable,
	serial,
	text,
	timestamp,
	uniqueIndex,
	varchar,
} from "drizzle-orm/pg-core";
import type { BankId } from "@/lib/banks";
import { timestamps } from "./helpers";
import { institutions } from "./institutions";
import { users } from "./users";

export const bankAccountStatuses = ["pending", "approved", "rejected"] as const;

export type BankAccountStatus = (typeof bankAccountStatuses)[number];

export const bankAccounts = pgTable(
	"bank_accounts",
	{
		id: serial("id").primaryKey(),
		institutionId: integer("institution_id")
			.notNull()
			.references(() => institutions.id, { onDelete: "cascade" }),
		bankId: varchar("bank_id", { length: 64 }).notNull().$type<BankId>(),
		accountNumber: varchar("account_number", { length: 32 }).notNull(),
		accountHolder: varchar("account_holder", { length: 255 }).notNull(),
		purpose: varchar("purpose", { length: 100 }),
		evidenceUrl: text("evidence_url"),
		evidenceImage: text("evidence_image"),
		status: varchar("status", { length: 20 })
			.default("pending")
			.notNull()
			.$type<BankAccountStatus>(),
		// Seeded rows have no submitter.
		submittedBy: text("submitted_by").references(() => users.id),
		reviewedBy: text("reviewed_by").references(() => users.id),
		reviewedAt: timestamp("reviewed_at"),
		adminNotes: text("admin_notes"),
		...timestamps,
	},
	(table) => [
		uniqueIndex("bank_accounts_active_unique")
			.on(table.institutionId, table.bankId, table.accountNumber)
			.where(sql`${table.status} <> 'rejected'`),
		index("bank_accounts_institution_status_idx").on(
			table.institutionId,
			table.status,
		),
		check(
			"bank_accounts_evidence_present",
			sql`evidence_url is not null or evidence_image is not null`,
		),
	],
);

export const bankAccountsRelations = relations(bankAccounts, ({ one }) => ({
	institution: one(institutions, {
		fields: [bankAccounts.institutionId],
		references: [institutions.id],
	}),
	submitter: one(users, {
		fields: [bankAccounts.submittedBy],
		references: [users.id],
		relationName: "submitter",
	}),
	reviewer: one(users, {
		fields: [bankAccounts.reviewedBy],
		references: [users.id],
		relationName: "reviewer",
	}),
}));

export type BankAccount = typeof bankAccounts.$inferSelect;
export type NewBankAccount = typeof bankAccounts.$inferInsert;
