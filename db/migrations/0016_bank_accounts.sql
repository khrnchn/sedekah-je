CREATE TABLE "bank_accounts" (
	"id" serial PRIMARY KEY NOT NULL,
	"institution_id" integer NOT NULL,
	"bank_id" varchar(64) NOT NULL,
	"account_number" varchar(32) NOT NULL,
	"account_holder" varchar(255) NOT NULL,
	"purpose" varchar(100),
	"evidence_url" text,
	"evidence_image" text,
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"submitted_by" text,
	"reviewed_by" text,
	"reviewed_at" timestamp,
	"admin_notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp,
	CONSTRAINT "bank_accounts_evidence_present" CHECK (evidence_url is not null or evidence_image is not null)
);
--> statement-breakpoint
ALTER TABLE "qr_reports" ADD COLUMN "bank_account_id" integer;--> statement-breakpoint
ALTER TABLE "bank_accounts" ADD CONSTRAINT "bank_accounts_institution_id_institutions_id_fk" FOREIGN KEY ("institution_id") REFERENCES "public"."institutions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_accounts" ADD CONSTRAINT "bank_accounts_submitted_by_users_id_fk" FOREIGN KEY ("submitted_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_accounts" ADD CONSTRAINT "bank_accounts_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "bank_accounts_active_unique" ON "bank_accounts" USING btree ("institution_id","bank_id","account_number") WHERE "bank_accounts"."status" <> 'rejected';--> statement-breakpoint
CREATE INDEX "bank_accounts_institution_status_idx" ON "bank_accounts" USING btree ("institution_id","status");--> statement-breakpoint
ALTER TABLE "qr_reports" ADD CONSTRAINT "qr_reports_bank_account_id_bank_accounts_id_fk" FOREIGN KEY ("bank_account_id") REFERENCES "public"."bank_accounts"("id") ON DELETE set null ON UPDATE no action;