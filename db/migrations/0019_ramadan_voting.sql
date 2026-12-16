CREATE TABLE "campaign_audit" (
	"id" serial PRIMARY KEY NOT NULL,
	"actor" text NOT NULL,
	"action" text NOT NULL,
	"details" jsonb NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "campaign_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"year" integer NOT NULL,
	"mosque" integer NOT NULL,
	"kind" text NOT NULL,
	"platform" text NOT NULL,
	"browser" text NOT NULL,
	"network" text NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "campaign_results" (
	"year" integer PRIMARY KEY NOT NULL,
	"standings" jsonb NOT NULL,
	"voters" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "campaign_votes" (
	"year" integer NOT NULL,
	"voter" text NOT NULL,
	"mosque" integer NOT NULL,
	"slot" integer NOT NULL,
	"platform" text,
	"cast_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_votes_year_voter_mosque_unique" UNIQUE("year","voter","mosque"),
	CONSTRAINT "campaign_votes_year_voter_slot_unique" UNIQUE("year","voter","slot"),
	CONSTRAINT "three_slots" CHECK ("campaign_votes"."slot" between 1 and 3)
);
--> statement-breakpoint
CREATE TABLE "prayer_schedule" (
	"evening" date PRIMARY KEY NOT NULL,
	"maghrib" timestamp with time zone NOT NULL,
	"manual" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "voting_sessions" (
	"year" integer PRIMARY KEY NOT NULL,
	"paused" boolean DEFAULT false NOT NULL,
	"active" boolean DEFAULT false NOT NULL,
	"duration" integer DEFAULT 30 NOT NULL,
	"generated" boolean DEFAULT false NOT NULL,
	"frozen_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "ramadhan_campaigns" ADD COLUMN "admin_pick" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "ramadhan_campaigns" ADD COLUMN "reveal_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "campaign_votes" ADD CONSTRAINT "campaign_votes_year_voting_sessions_year_fk" FOREIGN KEY ("year") REFERENCES "public"."voting_sessions"("year") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign_votes" ADD CONSTRAINT "campaign_votes_voter_users_id_fk" FOREIGN KEY ("voter") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign_votes" ADD CONSTRAINT "campaign_votes_mosque_institutions_id_fk" FOREIGN KEY ("mosque") REFERENCES "public"."institutions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "campaign_events_network_at_index" ON "campaign_events" USING btree ("network","at");--> statement-breakpoint
CREATE INDEX "campaign_events_browser_mosque_at_index" ON "campaign_events" USING btree ("browser","mosque","at");--> statement-breakpoint
CREATE INDEX "campaign_events_year_kind_mosque_index" ON "campaign_events" USING btree ("year","kind","mosque");
--> statement-breakpoint
INSERT INTO voting_sessions(year) VALUES(2027);
--> statement-breakpoint
UPDATE ramadhan_campaigns SET admin_pick=true WHERE year=2027 AND day_number=27;

--> statement-breakpoint
-- WLY01 via api.waktusolat.app/v2/solat/WLY01, including closing Maghrib
INSERT INTO prayer_schedule(evening, maghrib) VALUES
('2027-02-07','2027-02-07T19:29:00+08:00'),
('2027-02-08','2027-02-08T19:29:00+08:00'),
('2027-02-09','2027-02-09T19:29:00+08:00'),
('2027-02-10','2027-02-10T19:29:00+08:00'),
('2027-02-11','2027-02-11T19:29:00+08:00'),
('2027-02-12','2027-02-12T19:29:00+08:00'),
('2027-02-13','2027-02-13T19:29:00+08:00'),
('2027-02-14','2027-02-14T19:29:00+08:00'),
('2027-02-15','2027-02-15T19:29:00+08:00'),
('2027-02-16','2027-02-16T19:29:00+08:00'),
('2027-02-17','2027-02-17T19:29:00+08:00'),
('2027-02-18','2027-02-18T19:29:00+08:00'),
('2027-02-19','2027-02-19T19:29:00+08:00'),
('2027-02-20','2027-02-20T19:29:00+08:00'),
('2027-02-21','2027-02-21T19:29:00+08:00'),
('2027-02-22','2027-02-22T19:29:00+08:00'),
('2027-02-23','2027-02-23T19:29:00+08:00'),
('2027-02-24','2027-02-24T19:29:00+08:00'),
('2027-02-25','2027-02-25T19:29:00+08:00'),
('2027-02-26','2027-02-26T19:29:00+08:00'),
('2027-02-27','2027-02-27T19:29:00+08:00'),
('2027-02-28','2027-02-28T19:29:00+08:00'),
('2027-03-01','2027-03-01T19:29:00+08:00'),
('2027-03-02','2027-03-02T19:29:00+08:00'),
('2027-03-03','2027-03-03T19:29:00+08:00'),
('2027-03-04','2027-03-04T19:28:00+08:00'),
('2027-03-05','2027-03-05T19:28:00+08:00'),
('2027-03-06','2027-03-06T19:28:00+08:00'),
('2027-03-07','2027-03-07T19:28:00+08:00'),
('2027-03-08','2027-03-08T19:28:00+08:00'),
('2027-03-09','2027-03-09T19:28:00+08:00');
--> statement-breakpoint
UPDATE ramadhan_campaigns c SET reveal_at=p.maghrib
FROM prayer_schedule p WHERE c.year=2027 AND p.evening=c.featured_date-1;
--> statement-breakpoint
-- Only the server database role should read or write campaign activity.
ALTER TABLE campaign_votes ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE campaign_events ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE campaign_audit ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE campaign_results ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE voting_sessions ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE prayer_schedule ENABLE ROW LEVEL SECURITY;
