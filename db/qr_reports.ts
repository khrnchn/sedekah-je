import { relations } from "drizzle-orm";
import {
	integer,
	pgTable,
	serial,
	text,
	timestamp,
	varchar,
} from "drizzle-orm/pg-core";
import type {
	QrReportReason,
	QrReportStatus,
} from "@/lib/features/qr-report/reasons";
import { bankAccounts } from "./bank_accounts";
import { timestamps } from "./helpers";
import { institutions } from "./institutions";
import { users } from "./users";

export const qrReports = pgTable("qr_reports", {
	id: serial("id").primaryKey(),
	institutionId: integer("institution_id")
		.notNull()
		.references(() => institutions.id, { onDelete: "cascade" }),
	reason: varchar("reason", { length: 32 }).notNull().$type<QrReportReason>(),
	bankAccountId: integer("bank_account_id").references(() => bankAccounts.id, {
		onDelete: "set null",
	}),
	note: text("note"),
	// Optional: anonymous reports are allowed.
	reporterId: text("reporter_id").references(() => users.id),
	status: varchar("status", { length: 20 })
		.default("open")
		.notNull()
		.$type<QrReportStatus>(),
	reviewedBy: text("reviewed_by").references(() => users.id),
	reviewedAt: timestamp("reviewed_at"),
	...timestamps,
});

export const qrReportsRelations = relations(qrReports, ({ one }) => ({
	institution: one(institutions, {
		fields: [qrReports.institutionId],
		references: [institutions.id],
	}),
	bankAccount: one(bankAccounts, {
		fields: [qrReports.bankAccountId],
		references: [bankAccounts.id],
	}),
	reporter: one(users, {
		fields: [qrReports.reporterId],
		references: [users.id],
		relationName: "reporter",
	}),
	reviewer: one(users, {
		fields: [qrReports.reviewedBy],
		references: [users.id],
		relationName: "reviewer",
	}),
}));

export type QrReport = typeof qrReports.$inferSelect;
export type NewQrReport = typeof qrReports.$inferInsert;
