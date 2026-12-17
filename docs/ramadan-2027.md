# Ramadan 2027 launch

Apply `0019_ramadan_voting.sql` via the normal migration process against the existing schema before releasing the app. It seeds WLY01 from 7 February through 9 March, including the closing evening. It locks the existing 27th selection in place. Check the following privately in production before opening voting.

```sql
SELECT count(*) = 1 AS reserved
FROM ramadhan_campaigns
WHERE year = 2027 AND day_number = 27 AND admin_pick
  AND reveal_at = '2027-03-05 19:28:00+08';

SELECT i.state, min(c.day_number) AS first_appearance
FROM ramadhan_campaigns c JOIN institutions i ON i.id = c.institution_id
WHERE c.year = 2026 GROUP BY i.state ORDER BY first_appearance;
```

- Verify the reserved row and rotation. The first appearance of each state in 2026 determines the order. Regions missing from that year follow in directory order, including Putrajaya.
- Confirm Google sign-in returns to a dedicated mosque page. Check that the ingress overwrites client IP headers used for rate limiting. Keep the Better Auth secret stable because it also keys the campaign browser and network hashes.
- Voting opens on release (17 December 2026 MYT) and closes at 6pm on 7 February MYT, before the first Maghrib. Admins can pause voting in **Pengundian**. The first standings request or server check after closing freezes the results.
- In **Analitik**, shares count actions. Visitors count distinct referred browsers. Votes count current choices following a visit to the same mosque in the preceding 24 hours. A browser can account for multiple accounts. PostHog receives explicit events independently.
- In **Kalendar**, preview the proposed schedule while voting is open. After closing, save any required manual fills in the editor. To use 29 days, choose the duration, confirm replacement and generate again. The first day is 8 February. Confirm that date against the official calendar before voting closes.
- Within about 30 seconds of closing, the server generates the 30-day calendar and activates it, with actor `auto` in the audit log. Nights without a voted mosque stay empty until an admin fills them. An ineligible night 27 selection blocks this, so check it before closing. If the official first day moves, update `closes`, `ramadan` and `campaignDate` in `lib/ramadan-voting.ts` and the dates in the voting copy.
- Use **Muat semula Waktu Solat** to refresh both monthly schedules. A failed fetch leaves stored times intact. Manual corrections persist across refreshes. Changes to the duration require confirmed regeneration before the evening preceding day 20. On a 29-day calendar the final regional QR is for 1 Syawal.
