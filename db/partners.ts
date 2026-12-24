import { sql } from "drizzle-orm";
import {
	check,
	index,
	integer,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
	uuid,
} from "drizzle-orm/pg-core";
import type { PartnerScope } from "@/lib/features/partners/scopes";
import { users } from "./users";

export const partnerApplications = pgTable(
	"partner_applications",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		applicantUserId: text("applicant_user_id").references(() => users.id, {
			onDelete: "set null",
		}),
		organization: text("organization").notNull(),
		app: text("app").notNull(),
		website: text("website").notNull(),
		email: text("email").notNull(),
		useCase: text("use_case").notNull(),
		monthlyVolume: integer("monthly_volume").notNull(),
		scopes: text("scopes").array().$type<PartnerScope[]>().notNull(),
		dedupe: text("dedupe").notNull(),
		status: text("status")
			.$type<"unverified" | "pending" | "approved" | "rejected">()
			.notNull()
			.default("unverified"),
		challengeDigest: text("challenge_digest").unique(),
		challengeExpiresAt: timestamp("challenge_expires_at", {
			withTimezone: true,
		}).notNull(),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		verifiedAt: timestamp("verified_at", { withTimezone: true }),
	},
	(t) => [
		uniqueIndex("partner_applications_active_dedupe")
			.on(t.dedupe)
			.where(sql`status IN ('pending', 'approved')`),
		index("partner_applications_queue").on(t.status, t.verifiedAt),
		check(
			"partner_application_status",
			sql`${t.status} IN ('unverified', 'pending', 'approved', 'rejected')`,
		),
	],
).enableRLS();

export const partners = pgTable("partners", {
	approvedScopes: text("approved_scopes")
		.array()
		.$type<PartnerScope[]>()
		.notNull(),
	id: uuid("id").defaultRandom().primaryKey(),
	applicationId: uuid("application_id")
		.notNull()
		.unique()
		.references(() => partnerApplications.id),
}).enableRLS();

export const partnerCredentials = pgTable(
	"partner_credentials",
	{
		id: uuid("id").primaryKey(),
		partnerId: uuid("partner_id")
			.notNull()
			.references(() => partners.id),
		digest: text("digest").notNull().unique(),
		scopes: text("scope").array().$type<PartnerScope[]>().notNull(),
		expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
		revokedAt: timestamp("revoked_at", { withTimezone: true }),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(t) => [
		uniqueIndex("partner_credentials_current")
			.on(t.partnerId)
			.where(sql`revoked_at IS NULL`),
	],
).enableRLS();

export const partnerAudit = pgTable(
	"partner_audit",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		applicationId: uuid("application_id")
			.notNull()
			.references(() => partnerApplications.id),
		actorId: text("actor_id")
			.notNull()
			.references(() => users.id),
		event: text("event")
			.$type<"approved" | "rejected" | "issued" | "rotated" | "revoked">()
			.notNull(),
		credentialId: uuid("credential_id").references(() => partnerCredentials.id),
		previousCredentialId: uuid("previous_credential_id").references(
			() => partnerCredentials.id,
		),
		reason: text("reason"),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(t) => [index("partner_audit_application").on(t.applicationId, t.createdAt)],
).enableRLS();

export const partnerRateLimits = pgTable("partner_rate_limits", {
	bucket: text("bucket").primaryKey(),
	count: integer("count").notNull(),
	resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
}).enableRLS();

export const partnerWebhooks = pgTable("partner_webhooks", {
	partnerId: uuid("partner_id")
		.primaryKey()
		.references(() => partners.id),
	endpointId: uuid("endpoint_id").notNull(),
	url: text("url").notNull(),
	secretSeed: uuid("secret_seed").notNull(),
}).enableRLS();

export const partnerWebhookEvents = pgTable(
	"partner_webhook_events",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		partnerId: uuid("partner_id")
			.notNull()
			.references(() => partners.id),
		endpointId: uuid("endpoint_id").notNull(),
		institutionId: integer("institution_id").notNull(),
		status: text("status")
			.$type<"pending" | "approved" | "rejected">()
			.notNull(),
		category: text("category").notNull(),
		slug: text("slug").notNull(),
		reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		deliveryStatus: text("delivery_status")
			.$type<"queued" | "delivered" | "failed" | "cancelled">()
			.default("queued")
			.notNull(),
		attempts: integer("attempts").default(0).notNull(),
		nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		claimId: uuid("claim_id"),
		lastAttemptAt: timestamp("last_attempt_at", { withTimezone: true }),
		lastHttpStatus: integer("last_http_status"),
		finishedAt: timestamp("finished_at", { withTimezone: true }),
	},
	(t) => [
		index("partner_webhook_events_due")
			.on(t.nextAttemptAt)
			.where(sql`delivery_status = 'queued'`),
		index("partner_webhook_events_finished")
			.on(t.finishedAt)
			.where(sql`delivery_status <> 'queued'`),
		index("partner_webhook_events_recent").on(t.partnerId, t.createdAt),
	],
).enableRLS();
