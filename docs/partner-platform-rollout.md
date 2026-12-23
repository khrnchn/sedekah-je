# SED-345 production rollout runbook

This runbook covers migrations `0021_partner_platform` and
`0022_partner_submission_scopes`, followed by the partner application code. It
does not authorize a production migration or deployment. The `main` branch has
recent production deployments; coordinate with the deployment owner and hold
automatic production promotion until every schema and edge-control gate below
is complete.

## 1. Release gates and backup

1. Confirm the exact `main` and release commit SHAs, hosting provider's
   production branch, automatic deployment behavior, preview behavior, and
   rollback operator. Pause/hold production promotion while the database is
   prepared. Do not rely on branch protection as a gate.
2. Configure and verify an edge/WAF rate rule for public application and email
   verification requests. Use only the provider's authoritative client address,
   confirm the actual Server Action request path, and restrict origin access so
   clients cannot bypass the edge. Do not trust a client-supplied
   `X-Forwarded-For` value. This is a release gate: the application has shared
   database quotas, but the global apply and verification buckets can be
   exhausted from many source addresses.
3. Take a provider-managed, restorable backup/snapshot immediately before the
   migration window. Record its recovery point and verify the documented restore
   operator/path. Rehearse restoration in a disposable environment.
4. Agree on a maintenance window and stop other schema deployments. Ensure the
   team can observe active transactions and terminate only the migration session
   if lock acquisition exceeds the agreed timeout.

## 2. Read-only schema and role preflight

Run these checks with a read-only production connection. Record sanitized
results; do not export application rows or credentials.

1. Confirm the Drizzle migration history ends at 0020 and that the 0021/0022
   hashes/tags are not already installed. Check for partial/manual partner
   objects before proceeding.
2. Inspect current table definitions, constraints, and indexes for
   `institutions`, `partner_applications`, `partners`, and
   `partner_credentials`. Confirm 0021/0022 are the expected next migrations.
3. Check table size and active sessions/locks for `institutions` and
   `partner_credentials`. The 0022 type conversion takes a strong table lock and
   may rewrite `partner_credentials`; the new institution foreign key validates
   existing rows and also needs a lock. Schedule accordingly.
4. Identify the exact runtime database role without printing its connection
   string. Check `rolsuper`, `rolbypassrls`, table ownership, table privileges,
   and RLS state. All five partner tables have RLS enabled and no policies in
   these migrations. The server role must access them through ownership or
   approved BYPASSRLS/policies; anonymous roles must have no access. Do not add
   broad public grants. If explicit grants are needed, grant only the required
   schema usage and table operations to the runtime role and record the change.
5. Confirm no old production application code references the new partner
   tables. The current old app does not; 0021/0022 are schema-first compatible
   with it because the tables and nullable institution column are additive and
   Better Auth `api_keys` are unchanged.

## 3. Apply schema before application code

1. Rehearse the exact migrations and runtime-role checks on staging first.
2. Use the approved Drizzle migration runner, with a per-migration transaction,
   `lock_timeout` set to the agreed short value (for example `5s`), and a
   bounded `statement_timeout` (for example `5min`). The runner must update the
   Drizzle migration journal with the correct hashes. Do not run `drizzle-kit
   push --force`, and do not execute the SQL through an untracked/manual path
   that leaves migration history inconsistent.
3. Apply 0021, verify it committed and is journaled, then apply 0022. Stop on a
   lock timeout, unexpected rewrite duration, existing-object mismatch, or any
   journal/hash discrepancy. Do not blindly retry a partially completed
   migration.
4. Verify read-only that migration history includes both entries; partner tables
   and indexes exist; partner RLS is enabled; `partner_credentials.scope` is
   `text[]`; all existing partner identities have only
   `institutions:catalog:read`; and `institutions.onboarded_partner_id` is
   nullable with its intended foreign key.
5. Verify the runtime role's intended operations against staging and the
   production role metadata. Do not grant new scopes to existing Taubat or
   other Better Auth identities.

Applying schema first is safe for the prior application version because it
doesn't query these newly introduced tables or the new nullable institution
column. The new application version is **not** safe before both migrations.

## 4. Integrate and deploy code

1. Fetch current `origin/main`; create a clean integration worktree from that
   exact SHA and transplant only tracked feature files. Exclude ignored local
   database settings, seed data, credentials, browser profiles, and screenshots.
2. Resolve conflicts, then run the full test suite, type check, lint, build, and
   local/staging browser and API walkthrough on the integration result.
3. Ensure the staging edge rule, database-role checks, capture-only email flow,
   and scope tests pass. Confirm the catalog-only/submission-only denials and
   that fresh withdrawal is reflected immediately.
4. Promote only the exact verified code SHA after both production migrations
   have been confirmed. Since pushes/merges to `main` can result in a production
   deployment, do not push while schema readiness, WAF, review attribution, or
   deployment-owner coordination is incomplete.

## 5. Smoke and monitor

1. In staging, verify apply and capture-only email verification, admin approval
   of a requested subset, exact-scope key issuance/check, expiry, rotation and
   revocation. Verify that unselected scopes are denied.
2. In staging, submit a synthetic QR and check the resulting institution is
   `pending`, has `onboarded_partner_id`, and has null `contributor_id` and
   legacy `partner_id`. Confirm the supplied hunter does not create an account
   or receive email. Confirm admin and Telegram moderation show the partner
   organization.
3. Exercise the legacy Taubat Better Auth path in staging using its existing
   approved credential. Verify its `submissions:create` permission, legacy
   email attribution/receipt behavior, and no change to its credential or
   session. Do not use a real hunter address in this test.
4. If a production Taubat auth-path check is separately approved, use a
   deliberately invalid required submission field so authentication is checked
   before validation returns and no institution can be inserted. Do not send a
   successful submission as a smoke test.
5. Verify the credential-check, catalog and submission quotas; `401`/`403`/
   `429` behavior; private/no-store response headers; and immediate catalog
   withdrawal freshness. Monitor app errors, migration history, moderation
   notifications, and audit rows without printing credentials or personal data.
6. The catalog exports approved public QR fields. `qrContent` may itself encode
   contact or other personal data; the projection does not semantically inspect
   it. Apply the existing listing review/privacy policy before approving such
   content and communicate this limitation to catalog consumers.

## 6. Rollback

1. First disable new partner traffic at the application/edge and revoke affected
   partner keys. Preserve partner audit records. Roll the application code back
   to the last known-good commit if needed. The old app ignores the additive
   partner tables/column, but already-created partner submissions remain pending
   and need manual moderation because the old UI may not show their attribution.
2. Prefer retaining 0021/0022 after a code rollback. They are additive to old
   app usage, and retaining them avoids destroying applications, audit history,
   credentials, or partner-linked pending institutions.
3. If schema rollback is required, freeze writes and first take a separate
   backup/export of all partner applications, approved scopes, credential
   digests and metadata, audit rows, rate buckets, and institution partner IDs.
   Never export or log plaintext credentials; they are not stored in the DB.
4. Before reversing 0022, revoke all partner credentials and preserve every
   `text[]` scope value. Converting an array to scalar text is lossy for
   multi-scope keys; define an explicit mapping or keep the array data archived.
   Do not silently choose the first scope. Restore approval semantics from the
   preserved `approved_scopes` values if any partner data must remain.
5. Only after 0022 data is preserved/mapped may the type be converted back.
   Remove the institution FK and nullable column only after every
   `onboarded_partner_id` value is archived or otherwise handled. Drop 0021
   partner tables only if the business owner accepts deleting their live data
   and the archive is verified. Otherwise leave the additive schema installed.
6. If the database state or migration journal is uncertain, stop and use the
   provider restore procedure from the pre-migration snapshot rather than
   improvising reverse DDL. Verify restored schema, migration history, app
   health, and Taubat behavior before reopening traffic.
