import { relations, sql } from "drizzle-orm";
import {
	boolean,
	timestamp,
	jsonb,
	index,
	check,
	date,
	integer,
	pgTable,
	serial,
	text,
	unique,
} from "drizzle-orm/pg-core";
import { timestamps } from "./helpers";
import { institutions } from "./institutions";
import { users } from "./users";

export const ramadhanCampaigns = pgTable(
	"ramadhan_campaigns",
	{
		id: serial("id").primaryKey(),
		year: integer("year").notNull(),
		dayNumber: integer("day_number").notNull(),
		featuredDate: date("featured_date", { mode: "date" }).notNull(),
		institutionId: integer("institution_id")
			.notNull()
			.references(() => institutions.id),
		adminPick: boolean("admin_pick").default(false).notNull(),
		revealAt: timestamp("reveal_at", { withTimezone: true }),
		caption: text("caption"),
		curatedBy: text("curated_by").references(() => users.id),
		...timestamps,
	},
	(t) => [
		unique().on(t.year, t.dayNumber),
		unique().on(t.year, t.institutionId),
	],
);

export const ramadhanCampaignsRelations = relations(
	ramadhanCampaigns,
	({ one }) => ({
		institution: one(institutions),
		curator: one(users, {
			fields: [ramadhanCampaigns.curatedBy],
			references: [users.id],
		}),
	}),
);

export type RamadhanCampaign = typeof ramadhanCampaigns.$inferSelect;
export type NewRamadhanCampaign = typeof ramadhanCampaigns.$inferInsert;

const instant = (name: string) => timestamp(name, { withTimezone: true });
export const votingSessions = pgTable("voting_sessions", {
	year: integer().primaryKey(),
	paused: boolean().default(false).notNull(),
	active: boolean().default(false).notNull(),
	duration: integer().default(30).notNull(),
	generated: boolean().default(false).notNull(),
	frozenAt: instant("frozen_at"),
});
export const campaignVotes = pgTable(
	"campaign_votes",
	{
		year: integer()
			.notNull()
			.references(() => votingSessions.year),
		voter: text()
			.notNull()
			.references(() => users.id, { onDelete: "cascade" }),
		mosque: integer()
			.notNull()
			.references(() => institutions.id),
		slot: integer().notNull(),
		platform: text(),
		castAt: instant("cast_at").notNull().defaultNow(),
	},
	(t) => [
		unique().on(t.year, t.voter, t.mosque),
		unique().on(t.year, t.voter, t.slot),
		check("three_slots", sql`${t.slot} between 1 and 3`),
	],
);
export const campaignResults = pgTable("campaign_results", {
	year: integer().primaryKey(),
	standings: jsonb().notNull(),
	voters: integer().notNull(),
});
export const campaignEvents = pgTable(
	"campaign_events",
	{
		id: serial().primaryKey(),
		year: integer().notNull(),
		mosque: integer().notNull(),
		kind: text().notNull(),
		platform: text().notNull(),
		browser: text().notNull(),
		network: text().notNull(),
		at: instant("at").defaultNow().notNull(),
	},
	(t) => [
		index().on(t.network, t.at),
		index().on(t.browser, t.mosque, t.at),
		index().on(t.year, t.kind, t.mosque),
	],
);
export const prayerSchedule = pgTable("prayer_schedule", {
	evening: date().primaryKey(),
	maghrib: instant("maghrib").notNull(),
	manual: boolean().default(false).notNull(),
});
export const campaignAudit = pgTable("campaign_audit", {
	id: serial().primaryKey(),
	actor: text().notNull(),
	action: text().notNull(),
	details: jsonb().notNull(),
	at: instant("at").defaultNow().notNull(),
});
