import {
	pgEnum,
	index,
	pgTable,
	serial,
	text,
	timestamp,
} from "drizzle-orm/pg-core";
import { categories } from "@/lib/suggestion-categories";
import { users } from "./users";

export const suggestionCategory = pgEnum("suggestion_category", categories);
export const suggestions = pgTable(
	"suggestions",
	{
		id: serial("id").primaryKey(),
		userId: text("user_id").references(() => users.id, {
			onDelete: "set null",
		}),
		category: suggestionCategory("category").notNull(),
		message: text("message").notNull(),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
	},
	(t) => [index("suggestions_user_created_idx").on(t.userId, t.createdAt)],
).enableRLS();
