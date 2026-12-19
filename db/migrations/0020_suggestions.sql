CREATE TYPE "suggestion_category" AS ENUM ('feature','improvement','bug','design','other');
--> statement-breakpoint
CREATE TABLE "suggestions" (
 "id" serial PRIMARY KEY,
 "user_id" text REFERENCES "users"("id") ON DELETE SET NULL,
 "category" "suggestion_category" NOT NULL,
 "message" text NOT NULL,
 "created_at" timestamptz DEFAULT now() NOT NULL,
 "reviewed_at" timestamptz
);
--> statement-breakpoint
CREATE INDEX "suggestions_user_created_idx" ON "suggestions" ("user_id", "created_at");
--> statement-breakpoint
ALTER TABLE "suggestions" ENABLE ROW LEVEL SECURITY;
