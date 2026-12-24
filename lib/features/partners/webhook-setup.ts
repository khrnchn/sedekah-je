export function partnerWebhookSetupPrompt(organization: string) {
	return `Help ${organization} add Sedekah.je QR submission tracking and review webhooks.

Keep the numeric id returned by POST https://sedekah.je/api/institutions/submit for each successful submission. Associate it with your local submission record.

Check the current result with GET https://sedekah.je/api/partners/submissions/{id}. Send Authorization: Bearer <partner API key> from your server. The key needs submissions:create. A 200 JSON response has id, status (pending, approved, or rejected), and reviewedAt (a UTC ISO timestamp or null). It includes url only when approved. Handle 401 for a missing or invalid key, 403 for missing scope, 404 for an unknown ID or a submission your partner does not own, 429 for the rate limit (respect Retry-After), and 503 for temporary unavailability. The status limit is 120 authorized requests per hour per partner.

Add a public HTTPS POST endpoint on port 443. Sedekah.je sends JSON with id (a UUID for the event), event (the event name), institutionId (the numeric submission ID), status, and reviewedAt. Approved events also have the public url. For example:
{"id":"37e13943-0bc1-4d80-acac-3c54737af3fe","event":"institution.approved","institutionId":123,"status":"approved","reviewedAt":"2026-12-24T12:00:00.000Z","url":"https://sedekah.je/masjid/masjid-amanah"}

The three event names are institution.approved, institution.rejected, and institution.pending. Their status values are approved, rejected, and pending respectively. Rejected and pending events omit url. An undo back to pending sends reviewedAt null. An undo that changes approved to rejected sends institution.rejected.

Read X-Sedekah-Timestamp and X-Sedekah-Signature. Reject timestamps more than 5 minutes in the past or future. Verify HMAC SHA-256 over the timestamp string, a literal period, and the exact raw body bytes before parsing JSON. The signature is sha256= followed by 64 lowercase hex characters. Use a constant-time comparison and use the signing secret as a UTF-8 string. Node.js example:

import { createHmac, timingSafeEqual } from "node:crypto";
function verify(timestamp, signature, rawBody) {
  const secret = process.env.WEBHOOK_SIGNING_SECRET;
  if (!secret || !/^[0-9]{1,12}$/.test(timestamp ?? "")) return false;
  if (Math.abs(Math.floor(Date.now() / 1000) - Number(timestamp)) > 300) return false;
  if (!/^sha256=[0-9a-f]{64}$/.test(signature ?? "")) return false;
  const expected = createHmac("sha256", secret)
    .update(timestamp + ".")
    .update(rawBody)
    .digest();
  return timingSafeEqual(expected, Buffer.from(signature.slice(7), "hex"));
}

For valid events, durably record the event or enqueue it locally and reply 2xx within 4 seconds. Ignore repeated event ids after successful recording and still reply 2xx. Use the status endpoint as the source of truth when events arrive out of order. Keep the API key and signing secret in your own server environment variables (for example PARTNER_API_KEY and WEBHOOK_SIGNING_SECRET). Never paste them into an agent chat or share them in logs, and never commit them.

Tests to write: keep the ID from a successful submission and handle every status response and HTTP error above. Verify valid approval, rejection, and undo events. Reject missing or invalid signatures, modified raw bodies, and timestamps outside the 5 minute window. Verify duplicate IDs do not repeat side effects, out-of-order events do not overwrite the current state, and valid events get a 2xx within the deadline. Use fake credentials in tests.

Sedekah.je holds one webhook URL at a time. We will test staging first, then swap to production. Each URL change issues a new signing secret. Share the URLs only and exchange secrets separately.

Please send back your staging and production webhook URLs.`;
}
