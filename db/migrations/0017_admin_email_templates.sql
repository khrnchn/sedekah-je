CREATE TABLE "bank_account_approval_emails" (
	"bank_account_id" integer PRIMARY KEY NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"attempt_token" uuid,
	"attempted_at" timestamp with time zone,
	"message_id" text,
	"last_error" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "email_template_assignments" (
	"event" text PRIMARY KEY NOT NULL,
	"template_id" text NOT NULL,
	"subject" text NOT NULL,
	"published_by" text NOT NULL,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "email_template_drafts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"template_id" text,
	"origin" text,
	"event" text,
	"name" text NOT NULL,
	"subject" text NOT NULL,
	"html" text NOT NULL,
	"plain_text" text NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"published_revision" integer,
	"published_subject" text,
	"published_by" text,
	"published_at" timestamp with time zone,
	"pending_creation" jsonb,
	CONSTRAINT "email_template_drafts_template_id_unique" UNIQUE("template_id")
);
--> statement-breakpoint
ALTER TABLE "bank_account_approval_emails" ADD CONSTRAINT "bank_account_approval_emails_bank_account_id_bank_accounts_id_fk" FOREIGN KEY ("bank_account_id") REFERENCES "public"."bank_accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "bank_account_approval_emails_message_idx" ON "bank_account_approval_emails" USING btree ("message_id");