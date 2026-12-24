# Institution submissions

Send `POST https://sedekah.je/api/institutions/submit` with a
`multipart/form-data` body. Let your HTTP client set the multipart boundary.

## Authentication

- **Onboarded partner:** send `Authorization: Bearer <partner-key>`. The key
  must carry `submissions:create`. Invalid, expired, and revoked keys return
  `401` with code `invalid_api_key`. Catalog-only keys return `403` with code
  `insufficient_scope`. The limit is 30 authorized attempts per hour per
  partner, shared across rotations.
- **Legacy partner (including Taubat):** send an issued API key in `x-api-key`. It must have the
  `submissions: ["create"]` permission. Invalid, disabled, or expired keys return
  `401` with `code: "invalid_api_key"`. A verified key identifies the partner
  account, independently of the credited submitter.
- **Signed-in user:** send the existing sedekah.je session cookie. Missing
  authentication returns `401`. When `x-api-key` is present, key authentication
  takes precedence. When it is absent, explicit Authorization uses the new
  partner check. Failed key checks do not fall back to a session.

Partner keys are intended for server-to-server requests. Do not expose them in
browser code. Key request limits and contributor submission limits can return
`429` with `code: "rate_limited"`. Contributor limits are checked before duplicate
lookup, so a duplicate request can receive `429` instead of `409`.

## Attribution and privacy

New partner submissions record the authenticated partner identity and create a
new pending institution. The server validates the hunter name and email for
request compatibility, then discards both. It does not look up or create an
account, mark the address verified, grant ownership, or send the hunter a
receipt. This endpoint never updates an existing institution by ID.

Legacy partners retain email-based contributor attribution and existing receipt
behavior. A supplied address is not proof of ownership. Incorrect or
unconsented input may misattribute a record or notify someone who did not
submit it. Partners should transmit personal data only with the individual's
permission. Do not put hunter personal data in institution fields or QR
evidence.

## Multipart fields

| Field            | Contract                                                                                                                                                                                          |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`           | Required, nonempty institution name; trimmed.                                                                                                                                                     |
| `category`       | Required: `masjid`, `surau`, `tahfiz`, `kebajikan`, or `lain-lain`.                                                                                                                               |
| `state`          | Required Malaysian state/federal territory from the list below.                                                                                                                                   |
| `city`           | Required, nonempty; trimmed.                                                                                                                                                                      |
| `qrImage`        | Required nonempty image file, MIME type starting with `image/`, at most 5 MiB.                                                                                                                    |
| `submitterEmail` | Required for partners: valid email, at most 255 characters; trimmed and lowercased. Legacy attribution only. Onboarded requests validate and discard this value. Ignored for session attribution. |
| `submitterName`  | Required for partners: nonempty, at most 255 characters after trimming. Legacy contributor creation only. Onboarded requests validate and discard this value.                                     |
| `qrContent`      | Optional client-decoded content. Session requests can use it if server decoding fails. Partners must supply a server-readable QR image; otherwise receive `422`, `code: "unreadable_qr"`.         |
| `sourceUrl`      | Optional source reference; trimmed.                                                                                                                                                               |
| `address`        | Optional address; trimmed. Missing addresses may be reverse geocoded.                                                                                                                             |
| `lat`, `lon`     | Optional coordinates; supply both as finite numbers. Latitude must be between -90 and 90, longitude between -180 and 180. Missing coordinates may be geocoded.                                    |

Accepted states: `Johor`, `Kedah`, `Kelantan`, `Melaka`, `Negeri Sembilan`,
`Pahang`, `Perak`, `Perlis`, `Pulau Pinang`, `Sabah`, `Sarawak`, `Selangor`,
`Terengganu`, `W.P. Kuala Lumpur`, `W.P. Labuan`, `W.P. Putrajaya`.

A banned credited submitter returns `403`, `code: "submitter_banned"`.
Invalid fields or images return `400`. Successful submissions return HTTP `200`
and enter review with pending status:

```json
{ "status": "success", "id": 123 }
```

## Duplicate QR responses

An exact QR-content match returns HTTP `409`. The existing `status`, `code`, and
`message` stay the same; `existingInstitution` is optional. Clients should continue
handling `duplicate_qr` when that field is absent.

An approved match includes its public name and canonical URL:

```json
{
	"status": "error",
	"code": "duplicate_qr",
	"message": "This QR code already exists in the system.",
	"existingInstitution": {
		"id": 42,
		"name": "Masjid Amanah",
		"status": "approved",
		"url": "https://sedekah.je/masjid/masjid-amanah"
	}
}
```

A pending match owned by the authenticated caller includes only its ID and status:

```json
{
	"status": "error",
	"code": "duplicate_qr",
	"message": "This QR code already exists in the system.",
	"existingInstitution": { "id": 43, "status": "pending" }
}
```

Legacy partner ownership requires the stored `partnerId` to match the Better
Auth key's user ID. Onboarded partner ownership requires the stored
`onboardedPartnerId` to match its dedicated identity. Session ownership
requires the stored `contributorId` to match the
signed-in user ID. Supplying a matching submitter email does not grant access.

Other pending matches and all rejected matches (including the caller's own)
return the generic response:

```json
{
	"status": "error",
	"code": "duplicate_qr",
	"message": "This QR code already exists in the system."
}
```

When several records match, approved records take precedence, then owned pending
records, then all others. Ties use the lowest institution ID. Public URLs use the
stored category normalized to the current categories (for example, `mosque`
becomes `masjid`, and `others` becomes `lain-lain`).

A duplicate response identifies an existing record. It does **not** guarantee
that the attempted submission previously succeeded or that its submitted name,
location, or other details were saved. Duplicate requests stop before image
upload, geocoding, database insertion, or Telegram notification.

## Check review status

Send `GET https://sedekah.je/api/partners/submissions/123` with a Bearer
partner key carrying `submissions:create`. Use the ID returned by the
submission endpoint. The status check has its own limit of 120 authorized
requests per hour per partner, shared across its keys.

A successful response contains `id`, `status` (`pending`, `approved`, or
`rejected`), and `reviewedAt` (an ISO 8601 UTC timestamp or `null`). An
approved submission also includes its public `url`.

Missing IDs and IDs outside the authenticated partner's submissions return the
same `404`. Invalid or missing credentials return `401`, insufficient scope
returns `403`, reaching the limit returns `429`, and temporary unavailability returns `503`. Responses carry
`Cache-Control: no-store`.

## Review webhooks

An admin sets one webhook URL per partner at `/admin/partners`. Use a public
HTTPS endpoint on port 443, without URL credentials or a fragment. The
sender validates DNS when saving and before each delivery, connects directly
to a checked public address while verifying the original TLS identity, and
does not follow redirects.

Once configured, review status changes queue a JSON `POST`. The event names
are `institution.approved`, `institution.rejected`, and `institution.pending`
when a review is undone. Undoing an approval into rejected status sends
`institution.rejected`. Creating a pending submission does not send an event.

```json
{
	"id": "37e13943-0bc1-4d80-acac-3c54737af3fe",
	"event": "institution.approved",
	"institutionId": 123,
	"status": "approved",
	"reviewedAt": "2026-12-24T12:00:00.000Z",
	"url": "https://sedekah.je/masjid/masjid-amanah"
}
```

The `url` field appears only for approvals. `reviewedAt` is `null` when review
is undone into pending status. Acknowledge successful processing with any
`2xx` response. The sender has a four-second deadline, including DNS and TLS.
Each event gets up to five attempts, with delays of 1, 2, 4 and 8 minutes
after failures. Scheduled runs can add to those delays. Use the event ID to
deduplicate retries and manual resends. An interrupted attempt can have reached
your endpoint. Events can arrive out of order, so use the status endpoint if
you need the latest state.

The admin can view the ten most recent events per partner and resend a
delivered or failed event for the current endpoint with a fresh retry budget.
An active key with `submissions:create` is required to save a URL, rotate
the signing secret, or resend a delivery. Revoking API access clears the
webhook and cancels its queued deliveries. An HTTP request already in flight
may still finish. Rotating an API key preserves the webhook. Clearing or
replacing an endpoint cancels its queued deliveries.

Use **Copy setup prompt** in the partner's webhook section to share setup
instructions before an endpoint is configured. Test staging first, then
replace the URL with production. Each new URL issues a new signing secret.
Share credentials separately from the setup prompt.

### Verify the signature

The admin sees the secret once when setting a new URL or rotating the secret.
Share it securely with the partner. Rotation applies to subsequent attempts,
including retries. The key is the secret string as shown, encoded as UTF-8.
The sender uses HMAC SHA-256 over the Unix timestamp in seconds, a literal
period, and the exact raw request body.

```js
import { createHmac, timingSafeEqual } from "node:crypto";

function verify(timestamp, signature, rawBody, secret) {
	if (!/^[0-9]{1,12}$/.test(timestamp ?? "")) return false;
	if (Math.abs(Math.floor(Date.now() / 1000) - Number(timestamp)) > 300)
		return false;
	if (!/^sha256=[0-9a-f]{64}$/.test(signature ?? "")) return false;

	const expected = createHmac("sha256", secret)
		.update(timestamp + ".")
		.update(rawBody) // The request body as a Buffer, before parsing JSON
		.digest();
	return timingSafeEqual(expected, Buffer.from(signature.slice(7), "hex"));
}

// Read X-Sedekah-Timestamp and X-Sedekah-Signature from the request headers.
```

### Operations

Apply migrations `0024_partner_webhooks` and `0025_partner_webhook_lifecycle` before releasing the code. Configure
a stable, dedicated `PARTNER_WEBHOOK_MASTER_KEY` in the app and retry process.
It is 32 random bytes encoded as 64 hex characters. The database stores a
random seed per configuration. The server derives each partner's secret with
HMAC using the master key, partner ID and seed. Rotating a partner's secret
changes its seed. Losing or replacing the master key invalidates all issued
webhook secrets and requires reissuing them to partners.

The app attempts delivery after the review response and stores pending work
in Postgres. The repo has no scheduled job. The smallest deployment option is
a Railway Cron service using the same code and runtime configuration, running
`bun scripts/deliver-partner-webhooks.ts` on `*/5 * * * *`.
[Railway Cron Jobs](https://docs.railway.com/cron-jobs)

The command removes finished deliveries 90 days after completion, keeps
queued deliveries, drains up to 100 due events, and exits. Configure this schedule
before enabling partner webhooks so retries and work interrupted by restarts
are picked up even when the app receives no traffic.
