ALTER TABLE "partner_credentials" ALTER COLUMN "scope" SET DATA TYPE text[] USING ARRAY["scope"];
--> statement-breakpoint
ALTER TABLE "partners" ADD COLUMN "approved_scopes" text[];
--> statement-breakpoint
UPDATE "partners" SET "approved_scopes" = ARRAY['institutions:catalog:read'];
--> statement-breakpoint
ALTER TABLE "partners" ALTER COLUMN "approved_scopes" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "institutions" ADD COLUMN "onboarded_partner_id" uuid;
--> statement-breakpoint
ALTER TABLE "institutions" ADD CONSTRAINT "institutions_onboarded_partner_id_partners_id_fk" FOREIGN KEY ("onboarded_partner_id") REFERENCES "public"."partners"("id") ON DELETE no action ON UPDATE no action;
