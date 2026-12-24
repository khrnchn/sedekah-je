# SED-345 production rollout runbook

Production has neither `0021_partner_platform` nor
`0022_partner_submission_scopes`. Apply those migrations in order, followed by
`0023_partner_application_applicant` before deploying the partner application
code. Railway serves `sedekah.je` directly, with no Cloudflare in front, and
automatically deploys `main`. The Railway predeploy command does not run these
three migrations. Coordinate the schema change and release with the deployment
owner before merging into `main`.

## 1. Release gates and backup

1. Confirm the exact `main` and release commit SHAs, Railway preview behavior,
   and rollback operator. Hold merges to `main` until the database is ready.
2. On staging, confirm both actions require a session. Each account can make
   three eligible submissions and ten verification attempts per hour. Each
   contact address has a shared limit of three verification email attempts per
   hour. Check submission limits after validation and duplicate detection,
   with the account limit checked before the recipient limit. Confirm only the
   applicant's account can verify the contact email.
3. Take a provider-managed, restorable backup/snapshot immediately before the
   migration window. Record its recovery point and verify the documented restore
   operator/path. Rehearse restoration in a disposable environment.
4. Agree on a maintenance window and stop other schema deployments. Ensure the
   team can observe active transactions and terminate only the migration session
   if lock acquisition exceeds the agreed timeout.

## 2. Read-only schema and role preflight

Run these checks with a read-only production connection. Record sanitized
results; do not export application rows or credentials.

1. Confirm the Drizzle migration history ends at 0020 and that entries for
   0021 through 0023 are absent. Check for partial/manual partner
   objects before proceeding.
2. Inspect current table definitions, constraints, and indexes for
   `institutions`, `partner_applications`, `partners`, and
   `partner_credentials`. Confirm 0021 through 0023 are the expected next
   migrations.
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
   tables. The prior app can run with 0021 through 0023 installed because these
   migrations add partner tables and nullable columns without changing Better
   Auth `api_keys`.

## 3. Apply schema before application code

1. Rehearse the exact migrations and runtime-role checks on staging first.
2. Use the approved Drizzle migration runner, with a per-migration transaction,
   `lock_timeout` set to the agreed short value (for example `5s`), and a
   bounded `statement_timeout` (for example `5min`). The runner must update the
   Drizzle migration journal with the correct hashes. Do not run `drizzle-kit
   push --force`, and do not execute the SQL through an untracked/manual path
   that leaves migration history inconsistent.
3. Apply 0021, 0022, and 0023 in that order and verify their journal entries.
   Stop on a lock timeout, unexpected rewrite duration, existing-object
   mismatch, or any journal/hash discrepancy. Do not blindly retry a partially
   completed migration.
4. Verify read-only that migration history includes all three entries, partner
   tables and indexes exist, and partner RLS is enabled. Confirm
   `partner_credentials.scope` is `text[]` and any identities carried forward
   from 0021 have only `institutions:catalog:read`. Confirm
   `institutions.onboarded_partner_id` and
   `partner_applications.applicant_user_id` are nullable with their intended
   foreign keys. The applicant foreign key references `users.id` and clears
   the association on account deletion. Applications already present when
   0023 runs have no linked account. Verified records remain available for
   review and applicants with unverified records need to reapply while signed in.
5. Verify the runtime role's intended operations against staging and the
   production role metadata. Do not grant new scopes to existing Taubat or
   other Better Auth identities.

Deploy the new application version only after all three migrations are in
place.

## 4. Integrate and deploy code

1. Fetch current `origin/main`; create a clean integration worktree from that
   exact SHA and transplant only tracked feature files. Exclude ignored local
   database settings, seed data, credentials, browser profiles, and screenshots.
2. Resolve conflicts, then run the full test suite, type check, lint, build, and
   local/staging browser and API walkthrough on the integration result.
3. Ensure the staging account-limit checks, database-role checks, capture-only
   email flow, and scope tests pass. Confirm the catalog-only/submission-only
   denials and that fresh withdrawal is reflected immediately.
4. Merge the verified release into `main` only after all three production
   migrations, review attribution, and deployment-owner coordination are
   confirmed. Verify Railway deploys the expected commit.

## 5. Smoke and monitor

1. In staging, verify the signed-out redirect and return to the application
   after login. Apply using a contact email different from the login email and
   capture the verification message locally. Confirm the admin review shows
   both addresses. Test approval of a requested subset, exact-scope key
   issuance/check, expiry, rotation and revocation. Verify that unselected
   scopes are denied.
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

1. First disable new partner traffic at the application and revoke affected
   partner keys. Preserve partner audit records. Roll the application code back
   to the last known-good commit if needed. The old app ignores the additive
   partner tables/column, but already-created partner submissions remain pending
   and need manual moderation because the old UI may not show their attribution.
2. Prefer retaining 0021 through 0023 after a code rollback. Retaining them
   preserves applications, applicant account links, audit history, credentials,
   and partner-linked pending institutions.
3. If schema rollback is required, freeze writes and first take a separate
   backup/export of all partner applications and applicant account links,
   approved scopes, credential digests and metadata, audit rows, rate buckets,
   and institution partner IDs.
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
