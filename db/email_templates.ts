import {
	integer,
	jsonb,
	pgTable,
	text,
	timestamp,
	uuid,
} from "drizzle-orm/pg-core";
import type { EmailEvent } from "@/lib/email/template-content";

export const emailTemplateAssignments = pgTable("email_template_assignments", {
	event: text("event").primaryKey().$type<EmailEvent>(),
	templateId: text("template_id").notNull(),
	subject: text("subject").notNull(),
	publishedBy: text("published_by").notNull(),
	publishedAt: timestamp("published_at", { withTimezone: true })
		.notNull()
		.defaultNow(),
});

export const emailTemplateDrafts = pgTable("email_template_drafts", {
	id: uuid("id").primaryKey().defaultRandom(),
	templateId: text("template_id").unique(),
	origin: text("origin").$type<"api" | "dashboard">(),
	event: text("event").$type<EmailEvent>(),
	name: text("name").notNull(),
	subject: text("subject").notNull(),
	html: text("html").notNull(),
	plainText: text("plain_text").notNull(),
	revision: integer("revision").notNull().default(1),
	publishedRevision: integer("published_revision"),
	publishedSubject: text("published_subject"),
	publishedBy: text("published_by"),
	publishedAt: timestamp("published_at", { withTimezone: true }),
	pendingUpdate: jsonb("pending_update").$type<{
		html: string | null;
		text: string | null;
		reconciling?: boolean;
		expectedAssignment?: string;
	}>(),
	pendingCreation: jsonb("pending_creation").$type<{
		marker: string;
		templateId?: string;
		expectedAssignment?: string;
	}>(),
});
