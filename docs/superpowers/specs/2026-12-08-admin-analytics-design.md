# Admin analytics page

Status: draft, waiting for approval.

## Why

Umami is gone. Traffic now goes to Cloudflare Web Analytics and product events
(QR actions, saves, reports, errors) go to PostHog. Two dashboards in two tools
is friction, and neither knows institution names. One admin page should answer:

- Is the site healthy and how busy is it?
- Which institutions get looked at, and which ones turn views into QR actions?
- Is anything breaking for users?

Ramadhan is the stress case: last year one day hit about 100k visits.

## Goals

- `/admin/analytics`, admin only, replacing the external PostHog sidebar link.
- Cloudflare for traffic, PostHog for events, the database for institution names.
- Ranges of 7, 30 and 90 days (Cloudflare caps one query at 93 days and keeps
  about 6 months).
- Each source fails on its own: if PostHog is down, traffic still shows.

## Non-goals

- Realtime numbers. A 15 minute cache is fine.
- Per-user tracking. PostHog stays anonymous and cookieless.
- Storing history in our database. Revisit only if 6 months of Cloudflare history
  is not enough (for example year-over-year Ramadhan).
- A public stats page (the old footer "Data Trafik" link). Possible later.

## Anti-goals

- Page load cost that grows with site traffic. API calls are cached and counted
  per admin view, not per visitor, so Ramadhan traffic does not change them.
- Sending contributor data anywhere new.

## Approaches considered

| Approach                                                           | Trade-off                                                                                                            |
| ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| **A. Server components calling both APIs, cached 15 min (picked)** | Simple, matches the existing dashboard (`unstable_cache` + Suspense). Two small fetch modules.                       |
| B. Sync job copying stats into Postgres nightly                    | Unlimited history and joins in SQL, but a cron, a table and a migration for data we can already query. Overkill now. |
| C. Embed PostHog/Cloudflare iframes                                | No code, but PostHog shared dashboards cannot join institution names, and Cloudflare has no embed.                   |

## Design

Route: `app/(admin)/admin/analytics/` following the dashboard feature layout
(`page.tsx`, `_lib/`, `_components/`). The admin layout already enforces the role.

Data modules in `_lib/`:

- `cloudflare.ts`: one `fetch` to `https://api.cloudflare.com/client/v4/graphql`
  for `rumPageloadEventsAdaptiveGroups`, filtered by site tag and date range.
  Verified on the free plan: dimensions `date`, `requestPath`, `refererHost`,
  `deviceType`, `countryName`, `userAgentBrowser`, with `count` (page views) and
  `sum.visits`.
- `posthog.ts`: one `fetch` to `POST /api/projects/{id}/query` with HogQL,
  for event counts by day and by `institution_slug`, plus `$exception` counts.
  Rate limit is about 2,400 queries per hour, far above our cached use.
- Both wrapped in `unstable_cache` with a 15 minute revalidate and an
  `analytics` tag.

Sections, top to bottom:

1. Range switch (7 / 30 / 90 days) in the URL with `nuqs`.
2. KPI row: visits, page views (Cloudflare), QR actions (download + copy +
   share), QR action rate (QR actions / visits), client errors (PostHog).
3. Daily chart: visits as bars, QR actions as a line.
4. Institutions table: Cloudflare page views for `/{category}/{slug}` paths,
   PostHog QR actions by `institution_slug`, joined to the `institutions` table
   for name, category and state. Sort by views or by rate, so "many views, no
   QR actions" stands out (likely a broken or outdated QR).
5. Where visitors come from: top referrers, device split, top countries.
6. Other actions: saves, link shares, embeds copied, reports, claims,
   submissions.
7. Errors: top exception types with a link out to PostHog.

Missing env vars show a "not configured" note in that section instead of
throwing.

## Environment

Server only, added to `env.ts`:

- `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_WEB_ANALYTICS_SITE_TAG`,
  `CLOUDFLARE_ANALYTICS_API_TOKEN` (already in `.env.local`).
- `POSTHOG_PERSONAL_API_KEY` (scope: query read), `POSTHOG_PROJECT_ID`
  (`797551`). Needs creating in PostHog.

## Open questions for the owner

1. What decision should this page help most? It sets what goes at the top.
2. Is "views but no QR actions" per institution worth a highlight, for example
   a badge that links to the report queue?

## Left to the builder

Chart styling (reuse `components/ui/chart.tsx` and the dashboard charts),
skeletons, empty states, and exact HogQL.
