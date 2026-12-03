# Ramadhan 2027 readiness

Ticket: KC-293. Ramadhan 2027 starts around 8 Feb 2027.

## Intent

Have the 30 Hari 30 QR campaign and a missing-QR push ready before Ramadhan,
and make sure `/ramadhan` and the homepage banner look right after the
November redesign.

## Goals

- 30 Hari 30 QR runs for 2027 with no code change needed on the day.
- The `/ramadhan` page, the countdown and the homepage banner match the new
  theme in light and dark, on mobile and desktop.
- Visitors who already share their location, and are in Selangor, see the
  nearest masjid that still has no QR and a link to submit one.

## Non-goals

- Missing-QR data outside Selangor.
- Asking for location permission just for this block.
- A headline feature (daily reminders, last 10 nights, Ramadhan quest). Not
  picked yet.
- New Quest mechanics, badges or points.

## Anti-goals

- A permission prompt on first paint of `/ramadhan` or the homepage.
- Pushing missing-QR copy at people outside Selangor.
- Upcoming campaign days leaking into the client payload (current behaviour,
  keep it).

## Approaches

|     | Approach                                                                    | Decision                   |
| --- | --------------------------------------------------------------------------- | -------------------------- |
| A   | Reuse Mosque Quest data. Small location-gated block that links to `/quest`. | Picked                     |
| B   | Inline list of missing masjid with submit buttons on `/ramadhan`.           | Rejected, duplicates Quest |
| C   | Admin export for social and outreach.                                       | Later, only if wanted      |

## Work

1. **UI recheck.** Run the app, screenshot `/ramadhan` and each banner state
   (Ramadhan day, Friday, Sya'ban countdown, Quest progress) at mobile and
   desktop, light and dark. List and fix what looks off. Known suspect:
   `components/ramadhan-countdown.tsx` uses an old `Card` with `accent`
   styling, unlike the other banner states.
2. **2027 readiness.**
   - Check `getRamadhanWindowForGregorianYear(2027)` and the Islamic day
     boundary at Maghrib against the expected start date.
   - Check nav link, noindex flag, countdown window and banner order for the
     weeks before and after the start date.
   - 30 rows for 2027 are curated by hand in `/admin/ramadhan`. Nobody has
     done this yet. Needed at least a week before the start date.
3. **Missing-QR block.**
   - Shown on `/ramadhan`. The homepage banner keeps only the countdown; a
     list of mosques there crowded the hero.
   - Only runs when the Permissions API reports location as already granted.
     It never prompts. If the API is unavailable, the block stays hidden.
   - If the position is inside Selangor, show the nearest 1 to 3 Quest mosques
     with status Missing or In review, and a link to `/quest` (or the
     mosque's own Quest view).
   - Otherwise, render nothing.
   - Reuse the existing nearest logic and Quest queries. Mosques without
     coordinates are skipped.

## Constraints

- Public pages must not expose pending submitter names (existing Quest rule).
- Keep BM copy, no emoji, none of "hunt", "bounty" or sticker-album wording
  (Quest spec anti-goals).
- Follow existing cache profiles and tags.

## Calls made without you (change if wrong)

- "Location enabled" means already granted, so we never prompt.
- "Inside Selangor" is a bounding-box check on the coordinates, not a
  reverse geocode.
- Block is hidden, not replaced, outside Selangor or without location.

## Left to the builder

- Exact copy and placement inside `/ramadhan`.
- Selangor bounding box values, and whether Putrajaya and KL are excluded
  (Quest already cuts Putrajaya out of Sepang).
- Tests for the 2027 window and the nearest-missing selection.
