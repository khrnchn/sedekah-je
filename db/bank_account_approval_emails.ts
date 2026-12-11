import {
	index,
	integer,
	pgTable,
	text,
	timestamp,
	uuid,
} from "drizzle-orm/pg-core";
import { bankAccounts } from "@/db/bank_accounts";
import type { ApprovalEmailStatus } from "@/lib/email/approval-status";

export const bankAccountApprovalEmails = pgTable(
	"bank_account_approval_emails",
	{
		bankAccountId: integer("bank_account_id")
			.primaryKey()
			.references(() => bankAccounts.id, { onDelete: "cascade" }),
		status: text("status")
			.notNull()
			.default("pending")
			.$type<ApprovalEmailStatus>(),
		attemptToken: uuid("attempt_token"),
		attemptedAt: timestamp("attempted_at", { withTimezone: true }),
		messageId: text("message_id"),
		lastError: text("last_error"),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
	},
	(table) => [
		index("bank_account_approval_emails_message_idx").on(table.messageId),
	],
);
