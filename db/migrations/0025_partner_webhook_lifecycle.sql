ALTER TABLE "partner_webhook_events" ADD COLUMN "finished_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "partner_webhook_events_finished" ON "partner_webhook_events" USING btree ("finished_at") WHERE delivery_status <> 'queued';
--> statement-breakpoint
UPDATE public.partner_webhook_events
SET finished_at = COALESCE(last_attempt_at, created_at)
WHERE delivery_status <> 'queued';
--> statement-breakpoint
UPDATE public.partner_webhook_events AS event
SET delivery_status = 'cancelled', claim_id = NULL, finished_at = now()
WHERE delivery_status = 'queued'
  AND NOT EXISTS (
    SELECT 1 FROM public.partner_webhooks AS config
    WHERE config.partner_id = event.partner_id AND config.endpoint_id = event.endpoint_id
  );
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.queue_partner_webhook_event() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
	INSERT INTO public.partner_webhook_events
		(partner_id, endpoint_id, institution_id, status, category, slug, reviewed_at)
	SELECT partner_id, endpoint_id, NEW.id, NEW.status, NEW.category, NEW.slug,
		NEW.reviewed_at AT TIME ZONE 'UTC'
	FROM public.partner_webhooks
	WHERE partner_id = NEW.onboarded_partner_id
	FOR SHARE;

	RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE FUNCTION public.cancel_partner_webhook_events() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
	IF TG_OP = 'UPDATE' AND OLD.endpoint_id = NEW.endpoint_id THEN
		RETURN NULL;
	END IF;

	UPDATE public.partner_webhook_events
	SET delivery_status = 'cancelled', claim_id = NULL, finished_at = now()
	WHERE partner_id = OLD.partner_id AND endpoint_id = OLD.endpoint_id
		AND delivery_status = 'queued';

	RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER cancel_partner_webhook_events
AFTER DELETE OR UPDATE OF endpoint_id ON public.partner_webhooks
FOR EACH ROW EXECUTE FUNCTION public.cancel_partner_webhook_events();
