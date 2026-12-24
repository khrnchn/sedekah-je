# Partner onboarding and institution catalog

Apply at `/partners/apply`. The form sends a verification code to the contact
email. The code expires after 30 minutes and can be used once. Verified
applications appear in the admin queue. An application with the same normalized
contact email, website hostname, and app name can have one pending or approved
record. Rejected applicants can submit a new application. Request either or both
of `institutions:catalog:read` and `submissions:create`.

In **Admin → Manage → Partners**, review the organization's use case and
expected volume. Check each requested scope you intend to approve. Unchecked
scopes are excluded. Approval creates a dedicated partner identity with the
selected grants. Issue a key in a separate action by choosing an expiration
between 1 and 365 days. The key has exactly the approved scopes. Copy it from
the issuance response and deliver it through your approved secure channel.
Rotation retains the approved scopes and revokes the previous key in the same
transaction. Review decisions and key changes are recorded in the database
audit trail. Existing approved identities remain catalog-only.

## HTTP contract

Use `Authorization: Bearer <partner-key>` from your server. The submission capability is described in
[Institution submissions](./partner-submissions.md). Existing Better Auth
submission credentials, including Taubat, retain their existing permissions.

- `GET /api/partners/credentials/check` returns `valid`, `scopes`, and
  `expiresAt` for a valid key. It does not consume snapshot quota or update
  credential usage. It has a separate limit of 60 checks per hour per partner
  identity, shared across credential rotations.
- `GET /api/partners/catalog` returns one JSON document with `version`,
  `generatedAt`, and the complete `institutions` array ordered by institution
  ID. Send `Accept-Encoding: gzip` for gzip transport through the Next.js HTTP server. The catalog includes
  approved listings with nullable QR fields, including listings without a QR.
  The institution projection covers directory and detail fields. Contributor,
  application, review, and separate bank-account records are excluded.
- A missing, invalid, expired, or revoked key returns `401`. A key without the
  catalog scope returns `403` on the snapshot endpoint. Partners can download
  up to 30 snapshots per hour per identity, including across key rotation.
  A throttled request returns `429` with `Retry-After`.
- Each download authenticates, checks quota, and reads the current approved
  listings. Responses use `Cache-Control: private, no-store`.

## Rollout

1. Review migrations `0021_partner_platform` and `0022_partner_submission_scopes` and apply them to a
   disposable staging database. Confirm that the application database role can
   access the new RLS-enabled tables and that anonymous database roles cannot.
2. Configure the existing MailerSend API key and sender for the application. In
   staging, replace delivery with a capture-only adapter and test verification
   expiry, replay, dedupe, competing reviews, concurrent rotation, revocation,
   and catalog access with both current and legacy credentials.
3. Coordinate migration `0022` with the web rollout. It converts the catalog
   credential scope column from text to a text array and backfills all existing
   partner grants to catalog read. Pause requests that use the new partner
   tables during that change. Better Auth key tables are unaffected. A rollback
   to the previous web version requires restoring the old column type or
   retaining a compatible application version. Preserve audit history and
   review multi-scope keys before any downgrade.
4. Set retention for expired unverified applications and expired rate-limit
   buckets. Preserve verified applications, identities, credentials, and audit
   records according to the project's retention policy.

## Abuse control and content privacy

The application enforces shared PostgreSQL limits of 120 application stages per
hour globally and 3 per normalized contact email per hour. Verification has a
300-per-hour global limit. Partner catalog, submission, and credential-check
quotas are keyed by authenticated partner identity. These limits are shared
across app instances and do not trust client-supplied forwarding headers. The
global application and verification buckets can still be exhausted by traffic
from many source addresses.

Before public release, configure a provider edge/WAF rule to rate-limit requests
to the application and verification actions using only the provider's
authoritative client address. Lock the origin so clients cannot bypass that
edge, and verify the provider's actual Server Action request path and forwarded
address behavior in staging. Do not implement IP limits by reading an arbitrary
`X-Forwarded-For` value in the app. This upstream control is a release gate; it
has not been configured or verified by this repository change.

The export filters database columns and excludes account/contact, moderation,
application and separate bank-account records. It includes public approved
institution QR fields, including `qrContent`. An approved QR payload may itself
encode personal data or contact details; the export does not semantically scan
or redact that content. The API therefore guarantees field-level projection,
not that all values are free of PII. Review institution QR content under the
existing public-listing policy before approval and treat this as an explicit
privacy limitation for catalog consumers.
