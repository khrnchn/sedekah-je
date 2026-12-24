CREATE TABLE "partner_webhook_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"partner_id" uuid NOT NULL,
	"endpoint_id" uuid NOT NULL,
	"institution_id" integer NOT NULL,
	"status" text NOT NULL,
	"category" text NOT NULL,
	"slug" text NOT NULL,
	"reviewed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"delivery_status" text DEFAULT 'queued' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"next_attempt_at" timestamp with time zone DEFAULT now() NOT NULL,
	"claim_id" uuid,
	"last_attempt_at" timestamp with time zone,
	"last_http_status" integer
);
--> statement-breakpoint
ALTER TABLE "partner_webhook_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "partner_webhooks" (
	"partner_id" uuid PRIMARY KEY NOT NULL,
	"endpoint_id" uuid NOT NULL,
	"url" text NOT NULL,
	"secret_seed" uuid NOT NULL
);
--> statement-breakpoint
ALTER TABLE "partner_webhooks" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "partner_webhook_events" ADD CONSTRAINT "partner_webhook_events_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partner_webhooks" ADD CONSTRAINT "partner_webhooks_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "partner_webhook_events_due" ON "partner_webhook_events" USING btree ("next_attempt_at") WHERE delivery_status = 'queued';--> statement-breakpoint
CREATE INDEX "partner_webhook_events_recent" ON "partner_webhook_events" USING btree ("partner_id","created_at");
--> statement-breakpoint
CREATE FUNCTION public.queue_partner_webhook_event() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
	INSERT INTO public.partner_webhook_events
		(partner_id, endpoint_id, institution_id, status, category, slug, reviewed_at)
	SELECT partner_id, endpoint_id, NEW.id, NEW.status, NEW.category, NEW.slug,
		NEW.reviewed_at AT TIME ZONE 'UTC'
	FROM public.partner_webhooks
	WHERE partner_id = NEW.onboarded_partner_id;

	RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER queue_partner_webhook_event
AFTER UPDATE OF status ON public.institutions
FOR EACH ROW
WHEN (
	OLD.status IS DISTINCT FROM NEW.status
	AND NEW.onboarded_partner_id IS NOT NULL
	AND NEW.status IN ('approved', 'rejected', 'pending')
)
EXECUTE FUNCTION public.queue_partner_webhook_event();
