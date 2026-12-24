import { relations } from "drizzle-orm";
import {
	boolean,
	jsonb,
	pgTable,
	serial,
	text,
	timestamp,
	uuid,
	varchar,
} from "drizzle-orm/pg-core";
import type { ReviewMetadata } from "@/lib/features/institution-review/telegram-evidence";
import type {
	categories,
	institutionStatuses,
	states,
	supportedPayments,
} from "@/lib/institution-constants";
import { timestamps } from "./helpers";
import { partners } from "./partners";
import { users } from "./users";

export const institutions = pgTable("institutions", {
	id: serial("id").primaryKey(),
	name: varchar("name", { length: 255 }).notNull(),
	slug: text("slug").unique().notNull(),
	description: text("description"),
	category: varchar("category", { length: 50 })
		.notNull()
		.$type<(typeof categories)[number]>(),
	state: varchar("state", { length: 100 })
		.notNull()
		.$type<(typeof states)[number]>(),
	city: varchar("city", { length: 100 }).notNull(),
	address: text("address"),
	qrImage: text("qr_image"),
	qrContent: text("qr_content"),
	supportedPayment:
		jsonb("supported_payment").$type<(typeof supportedPayments)[number][]>(),
	// Store coordinates as [latitude, longitude]
	coords: jsonb("coords").$type<[number, number]>(),
	// Store social media links
	socialMedia: jsonb("social_media").$type<{
		facebook?: string;
		instagram?: string;
		website?: string;
	}>(),
	reviewMetadata: jsonb("review_metadata").$type<ReviewMetadata>(),
	// Workflow fields
	status: varchar("status", { length: 20 })
		.default("pending")
		.notNull()
		.$type<(typeof institutionStatuses)[number]>(),
	contributorId: text("contributor_id").references(() => users.id),
	contributorRemarks: text("contributor_remarks"),
	sourceUrl: text("source_url"),
	// Partner account whose API key submitted this row
	partnerId: text("partner_id").references(() => users.id),
	onboardedPartnerId: uuid("onboarded_partner_id").references(
		() => partners.id,
	),
	reviewedBy: text("reviewed_by").references(() => users.id),
	reviewedAt: timestamp("reviewed_at"),
	adminNotes: text("admin_notes"),

	// Legacy fields (keeping for backward compatibility)
	isVerified: boolean("is_verified").default(false).notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	...timestamps,
});

export const institutionsRelations = relations(institutions, ({ one }) => ({
	contributor: one(users, {
		fields: [institutions.contributorId],
		references: [users.id],
	}),
	reviewer: one(users, {
		fields: [institutions.reviewedBy],
		references: [users.id],
		relationName: "reviewer",
	}),
}));

export type Institution = typeof institutions.$inferSelect;
export type NewInstitution = typeof institutions.$inferInsert;

// Utility types for workflow management
export type InstitutionStatus = (typeof institutionStatuses)[number];
export type PendingInstitution = Institution & { status: "pending" };
export type ApprovedInstitution = Institution & { status: "approved" };
export type RejectedInstitution = Institution & { status: "rejected" };

// Helper type for creating new contributions (will have pending status by default)
export type NewContribution = Omit<NewInstitution, "status"> & {
	status?: "pending"; // Optional, defaults to pending for new contributions
};
