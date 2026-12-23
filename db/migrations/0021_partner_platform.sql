CREATE TABLE "partner_applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization" text NOT NULL,
	"app" text NOT NULL,
	"website" text NOT NULL,
	"email" text NOT NULL,
	"use_case" text NOT NULL,
	"monthly_volume" integer NOT NULL,
	"scopes" text[] NOT NULL,
	"dedupe" text NOT NULL,
	"status" text DEFAULT 'unverified' NOT NULL,
	"challenge_digest" text,
	"challenge_expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"verified_at" timestamp with time zone,
	CONSTRAINT "partner_applications_challenge_digest_unique" UNIQUE("challenge_digest"),
	CONSTRAINT "partner_application_status" CHECK ("partner_applications"."status" IN ('unverified', 'pending', 'approved', 'rejected'))
);
--> statement-breakpoint
ALTER TABLE "partner_applications" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "partner_audit" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"actor_id" text NOT NULL,
	"event" text NOT NULL,
	"credential_id" uuid,
	"previous_credential_id" uuid,
	"reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "partner_audit" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "partner_credentials" (
	"id" uuid PRIMARY KEY NOT NULL,
	"partner_id" uuid NOT NULL,
	"digest" text NOT NULL,
	"scope" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "partner_credentials_digest_unique" UNIQUE("digest")
);
--> statement-breakpoint
ALTER TABLE "partner_credentials" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "partner_rate_limits" (
	"bucket" text PRIMARY KEY NOT NULL,
	"count" integer NOT NULL,
	"reset_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "partner_rate_limits" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "partners" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	CONSTRAINT "partners_application_id_unique" UNIQUE("application_id")
);
--> statement-breakpoint
ALTER TABLE "partners" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "partner_audit" ADD CONSTRAINT "partner_audit_application_id_partner_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."partner_applications"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "partner_audit" ADD CONSTRAINT "partner_audit_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "partner_audit" ADD CONSTRAINT "partner_audit_credential_id_partner_credentials_id_fk" FOREIGN KEY ("credential_id") REFERENCES "public"."partner_credentials"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "partner_audit" ADD CONSTRAINT "partner_audit_previous_credential_id_partner_credentials_id_fk" FOREIGN KEY ("previous_credential_id") REFERENCES "public"."partner_credentials"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "partner_credentials" ADD CONSTRAINT "partner_credentials_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "partners" ADD CONSTRAINT "partners_application_id_partner_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."partner_applications"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "partner_applications_active_dedupe" ON "partner_applications" USING btree ("dedupe") WHERE status IN ('pending', 'approved');
--> statement-breakpoint
CREATE INDEX "partner_applications_queue" ON "partner_applications" USING btree ("status","verified_at");
--> statement-breakpoint
CREATE INDEX "partner_audit_application" ON "partner_audit" USING btree ("application_id","created_at");
--> statement-breakpoint
CREATE UNIQUE INDEX "partner_credentials_current" ON "partner_credentials" USING btree ("partner_id") WHERE revoked_at IS NULL;
