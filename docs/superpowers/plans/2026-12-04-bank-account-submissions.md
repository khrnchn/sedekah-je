# Bank Account Submissions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let signed-in users submit official bank account details for existing institutions, moderate them in admin, and show approved accounts on the institution page and MCP.

**Architecture:** A static bank catalogue (`lib/banks.ts`) plus one new `bank_accounts` table where every submission is a row with `pending` / `approved` / `rejected` status. Submission is a Server Action behind login; moderation is a new admin page modelled on `/admin/reports`. Wrong-details reports reuse `qr_reports` with a nullable `bank_account_id`.

**Tech Stack:** Next.js 16 App Router, React 19 (`useActionState`), Drizzle ORM 0.45 on PostgreSQL, Better Auth, Zod, Cloudflare R2 (`r2Storage`), shadcn/ui (`command`, `popover`, `dialog`), Bun test.

**Spec:** GitHub issue #599 (body plus the two comments: pilot dataset and bank catalogue). Decisions made in planning:

| #   | Decision                                                                       |
| --- | ------------------------------------------------------------------------------ |
| 1   | Login required to submit                                                       |
| 2   | No "Other / Lain-lain" bank option in MVP                                      |
| 3   | Wrong-details reports reuse `qr_reports`                                       |
| 4   | Approved accounts are exposed on the detail page **and** MCP `get_institution` |
| 5   | Pilot seed script included, inserts as `pending` only                          |

## Global Constraints

- Bun only: `bun test`, `bun run check`, `bun run type-check`.
- Public copy in Bahasa Malaysia. No em dashes anywhere (code, comments, commits).
- Never touch the production database. Run migrations and the seed script against a dev database only; the user applies them to prod.
- The working tree has unrelated uncommitted changes. Stage only the files a task lists (`git add <paths>`), never `git add -A` / `git add .`.
- Ask the user once before the first commit. After approval, commit per task. Commit subject: short, imperative, conventional prefix (`feat(bank-account): ...`), no body.
- Before using `unstable_cache`, `revalidateTag`, or Server Action APIs, read the matching guide in `node_modules/next/dist/docs/`. Invalidation uses a profile: `revalidateTag("institutions", "max")`.
- Account numbers are always strings. Never parse them to numbers.
- Do not reject an account number by bank-specific length rules. Only the generic 5 to 20 digit sanity range applies.
- Public responses go through an explicit allowlist (`toPublicInstitutionDetails`). Evidence, submitter, admin notes, and non-approved rows never leave the server publicly.
- Code style: no thin wrappers or single-use helpers; inline where it reads top-to-bottom.

## Review Focus

1. **Non-approved rows leaking publicly.** A pending or rejected account must never appear on the page, in MCP, or in the cached slug query. Pinned by the allowlist test in Task 5 and the `status = 'approved'` filter in both queries.
2. **Formatted or zero-led account numbers.** `"0012-3456 789"` must store as `"00123456789"`, never lose the leading zeros. Pinned in Task 2 tests.
3. **Duplicate submissions, including races and resubmission after rejection.** Same institution + bank + number is blocked while a pending or approved row exists, allowed again after rejection. Pinned by the partial unique index (Task 2) and the manual check in Task 3.
4. **Admin edits an account number on approve into one that is already approved.** Must show a friendly error, not a 500. Manual check in Task 6.
5. **Two admins acting on the same row from stale tabs.** The second action must be a no-op. `WHERE status = ...` guard in Task 6.

---

## File Map

| File                                                                                                                 | Task | Responsibility                          |
| -------------------------------------------------------------------------------------------------------------------- | ---- | --------------------------------------- |
| `lib/banks.ts` (+ `.test.ts`)                                                                                        | 1    | Bank catalogue, lookup, picker ordering |
| `db/bank_accounts.ts`, `db/qr_reports.ts`, `db/schema.ts`                                                            | 2    | Table, relations, report FK             |
| `db/migrations/0016_bank_accounts.sql`                                                                               | 2    | Generated migration                     |
| `lib/features/bank-account/validations.ts` (+ `.test.ts`)                                                            | 2    | Zod schemas, account number normalising |
| `lib/features/bank-account/actions.ts`                                                                               | 3    | `submitBankAccount` Server Action       |
| `lib/integrations/telegram.ts`                                                                                       | 3    | `logBankAccountSubmission`              |
| `components/institution/bank-account-section.tsx`                                                                    | 4, 5 | Public list + submit dialog             |
| `lib/queries/public-institution.ts` (+ test), `lib/queries/institutions.ts`                                          | 5    | Approved accounts in slug query         |
| `app/[institution]/[slug]/page-client.tsx`                                                                           | 5    | Render the section                      |
| `app/api/[transport]/route.ts`                                                                                       | 5    | MCP `get_institution`                   |
| `lib/features/bank-account/admin-actions.ts`                                                                         | 6    | Approve / reject                        |
| `app/(admin)/admin/bank-accounts/{page.tsx,bank-accounts-table.tsx,_lib/queries.ts}`                                 | 6    | Moderation page                         |
| `components/layout/{app-sidebar,nav-institutions,sidebar-badges}.tsx`                                                | 6    | Nav item + pending badge                |
| `lib/features/qr-report/*`, `app/api/reports/route.ts`, `components/institution/report-qr-button.tsx`, admin reports | 7    | Bank account reports                    |
| `scripts/seed-pilot-bank-accounts.ts`, `package.json`                                                                | 8    | Pilot data                              |

---

### Task 1: Bank catalogue

**Files:**

- Create: `lib/banks.ts`
- Test: `lib/banks.test.ts`

**Interfaces:**

- Produces:
  - `bankCategories = ["commercial", "islamic", "digital", "development"] as const`
  - `type Bank = { id: string; name: string; category: BankCategory; aliases: readonly string[]; active: boolean }`
  - `banks` (readonly, `as const satisfies readonly Bank[]`), `type BankId = (typeof banks)[number]["id"]`
  - `bankIds: [BankId, ...BankId[]]` (for `z.enum`)
  - `getBank(id: string): Bank | undefined`
  - `selectableBanks: readonly Bank[]`: active banks, `commonMosqueBankIds` first in that order, rest sorted by `name`

**Values:**

- The 48 entries exactly as in the issue's "Ready-to-use TypeScript seed" comment, each given `aliases` and `active`.
- `aliases`: `maybank` / `maybank-islamic`: `["Malayan Banking", "MBB"]`; `agrobank`: `["Bank Pertanian"]`; `bank-rakyat`: `["Bank Kerjasama Rakyat"]`; `bsn`: `["BSN", "Bank Simpanan Nasional"]`; `public-bank`: `["PBB"]`; `hong-leong-bank`: `["HLB"]`; all others `[]`.
- `active: false` for `kuwait-finance-house` and the wholesale banks the issue flags: `bank-of-america`, `bnp-paribas`, `deutsche-bank`, `jp-morgan-chase`, `mizuho-bank`, `mufg-bank`, `smbc`, `china-construction-bank`. All others `true`. Add one comment above the array: inactive means "confirm operational status before enabling".
- `commonMosqueBankIds = ["bank-islam", "maybank-islamic", "maybank", "bank-muamalat", "cimb-islamic", "rhb-islamic", "bank-rakyat"]`.

- [ ] **Step 1: Write failing tests** in `lib/banks.test.ts` (`bun:test`):
  - `banks.length === 48` and every `id` is unique.
  - `getBank("bsn")?.name === "Bank Simpanan Nasional (BSN)"`; `getBank("nope") === undefined`.
  - `selectableBanks.slice(0, 7).map(b => b.id)` equals `commonMosqueBankIds`.
  - `selectableBanks` contains no bank with `active === false` (check `kuwait-finance-house` and `smbc` absent).
  - After the first 7, names are in `localeCompare` order.
- [ ] **Step 2: Run** `bun test lib/banks.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement `lib/banks.ts`** with the interfaces above.
- [ ] **Step 4: Run** `bun test lib/banks.test.ts`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(bank-account): add Malaysian bank catalogue` (files: `lib/banks.ts lib/banks.test.ts`).

---

### Task 2: Schema, migration, validation

**Files:**

- Create: `db/bank_accounts.ts`, `lib/features/bank-account/validations.ts`, `lib/features/bank-account/validations.test.ts`
- Modify: `db/schema.ts` (export), `db/qr_reports.ts` (add column)
- Generated: `db/migrations/0016_bank_accounts.sql`, `db/migrations/meta/*`

**Interfaces:**

- Consumes: `BankId`, `bankIds`, `getBank` (Task 1)
- Produces:
  - `bankAccountStatuses = ["pending", "approved", "rejected"] as const` (in `db/bank_accounts.ts`, same pattern as `claimRequestStatuses`)
  - `bankAccounts` table, `bankAccountsRelations`, `type BankAccount`, `type NewBankAccount`, `type BankAccountStatus`
  - `qrReports.bankAccountId`
  - `normalizeAccountNumber(raw: string): string`
  - `bankAccountSubmissionSchema`, `type BankAccountSubmissionInput`
  - `bankAccountReviewSchema`, `type BankAccountReviewInput`
  - `BANK_EVIDENCE_MAX_BYTES = 5 * 1024 * 1024`

**`bank_accounts` columns:**

| Column                           | Type                                                                     |
| -------------------------------- | ------------------------------------------------------------------------ |
| `id`                             | `serial` PK                                                              |
| `institution_id`                 | `integer` not null, FK `institutions.id` `onDelete: "cascade"`           |
| `bank_id`                        | `varchar(64)` not null, `$type<BankId>()`                                |
| `account_number`                 | `varchar(32)` not null                                                   |
| `account_holder`                 | `varchar(255)` not null                                                  |
| `purpose`                        | `varchar(100)` nullable                                                  |
| `evidence_url`, `evidence_image` | `text` nullable                                                          |
| `status`                         | `varchar(20)` default `"pending"` not null, `$type<BankAccountStatus>()` |
| `submitted_by`                   | `text` FK `users.id`, **nullable** (seeded rows have no submitter)       |
| `reviewed_by`                    | `text` FK `users.id`                                                     |
| `reviewed_at`                    | `timestamp`                                                              |
| `admin_notes`                    | `text`                                                                   |
| `...timestamps`                  | from `db/helpers`                                                        |

Constraints:

- `uniqueIndex("bank_accounts_active_unique").on(institutionId, bankId, accountNumber).where(sql\`${table.status} <> 'rejected'\`)`
- `index("bank_accounts_institution_status_idx").on(institutionId, status)`
- `check("bank_accounts_evidence_present", sql\`evidence_url is not null or evidence_image is not null\`)`

`qr_reports.bank_account_id`: `integer` nullable, FK `bankAccounts.id` `onDelete: "set null"`.

**Schemas:**

- `normalizeAccountNumber`: remove whitespace and `-`.
- `bankAccountSubmissionSchema` (`z.object`):
  - `institutionId: z.coerce.number().int().positive()`
  - `bankId: z.enum(bankIds)` refined so `getBank(id)?.active === true`, message `"Sila pilih bank yang sah."`
  - `accountNumber`: string, transform `normalizeAccountNumber`, then regex `/^\d{5,20}$/`, message `"Nombor akaun mestilah 5 hingga 20 digit."`
  - `accountHolder: z.string().trim().min(3).max(255)`
  - `purpose: z.string().trim().max(100)`, empty becomes `undefined`
  - `evidenceUrl: z.string().trim().url("URL tidak sah")`, empty becomes `undefined`
  - `evidenceImage: z.instanceof(File)`, size-0 file becomes `undefined`; when present must be `type.startsWith("image/")` and `size <= BANK_EVIDENCE_MAX_BYTES` (messages copied from `lib/features/institution-review/submission-qr.ts`)
  - `website: z.string().optional()` (honeypot)
  - Object-level `superRefine`: if neither `evidenceUrl` nor `evidenceImage`, issue on path `["evidenceUrl"]`: `"Sila sertakan pautan rasmi atau gambar papan derma."`
- `bankAccountReviewSchema`: `id` (coerced positive int), `bankId: z.enum(bankIds)` (inactive allowed for admins), `accountNumber`, `accountHolder`, `purpose` as above, `adminNotes: z.string().trim().max(1000)` optional.

- [ ] **Step 1: Write failing tests** in `validations.test.ts`. Base valid input: `{ institutionId: "1", bankId: "bank-islam", accountNumber: "12047010001542", accountHolder: "Masjid Contoh", evidenceUrl: "https://example.com" }`.
  - `normalizeAccountNumber("1204-7010 001542") === "12047010001542"`
  - `"0012-3456 789"` parses to `accountNumber === "00123456789"` (string, zeros kept)
  - rejects `"12AB34"` and `"1234"` (too short)
  - rejects `bankId: "fake-bank"` and `bankId: "kuwait-finance-house"`
  - rejects when both evidence fields are missing, with the error on `evidenceUrl`
  - accepts image-only: `new File([new Uint8Array(10)], "a.png", { type: "image/png" })` and no URL
  - rejects `text/plain` file; rejects a file of `BANK_EVIDENCE_MAX_BYTES + 1` bytes
  - `purpose: "  "` parses to `undefined`
  - `bankAccountReviewSchema` accepts `bankId: "kuwait-finance-house"`
- [ ] **Step 2: Run** `bun test lib/features/bank-account`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement** `db/bank_accounts.ts`, the `qr_reports` column, the `db/schema.ts` export, and `validations.ts`.
- [ ] **Step 4: Run** `bun test lib/features/bank-account`. Expected: PASS.
- [ ] **Step 5: Generate the migration** with `bunx drizzle-kit generate --name bank_accounts`. Expected: `db/migrations/0016_bank_accounts.sql` containing `CREATE TABLE "bank_accounts"`, the partial unique index with `WHERE`, the check constraint, and `ALTER TABLE "qr_reports" ADD COLUMN "bank_account_id"`. Read the SQL; it must not drop or alter anything else.
- [ ] **Step 6: Apply to the dev database only** (`bunx drizzle-kit migrate`, after confirming `DIRECT_URL` / `DATABASE_URL` point at dev). If unsure which DB the env points at, stop and ask.
- [ ] **Step 7: Run** `bun run type-check && bun run check`. Expected: no errors.
- [ ] **Step 8: Commit** `feat(bank-account): add bank_accounts table and validation`.

---

### Task 3: Submit Server Action

**Files:**

- Create: `lib/features/bank-account/actions.ts`
- Modify: `lib/integrations/telegram.ts`

**Interfaces:**

- Consumes: `bankAccountSubmissionSchema`, `bankAccounts`, `getBank`, `r2Storage.uploadFile(buffer): Promise<string>`, `r2Storage.deleteFile(url)`
- Produces:
  ```ts
  export type SubmitBankAccountState =
  	| { status: "idle" }
  	| { status: "success"; message: string }
  	| {
  			status: "error";
  			message: string;
  			fieldErrors?: Record<string, string[]>;
  	  };
  export async function submitBankAccount(
  	prev: SubmitBankAccountState,
  	formData: FormData,
  ): Promise<SubmitBankAccountState>;
  export async function logBankAccountSubmission(entry: {
  	institutionName: string;
  	bankName: string;
  	accountNumber: string;
  	accountHolder: string;
  	purpose?: string;
  	submitterName: string;
  	submitterEmail: string;
  	evidenceUrl?: string;
  	evidenceImage?: string;
  }): Promise<void>; // in lib/integrations/telegram.ts, shaped like logInstitutionClaim
  ```

**Order of checks in `submitBankAccount`:**

1. Session via `auth.api.getSession({ headers: await headers() })`. None: error `"Sila log masuk untuk menghantar maklumat akaun bank."`
2. `safeParse`. Failure: error `"Sila semak maklumat yang diisi."` with `fieldErrors` from `flatten().fieldErrors`.
3. Honeypot `website` set: return the normal success state, write nothing.
4. Non-admin: count rows with `submittedBy = user.id` and `createdAt >= now - 24h`. `>= 3`: error `"Anda telah mencapai had 3 penghantaran sehari. Sila cuba lagi esok."`
5. Institution exists and `status = 'approved'`, else `"Institusi tidak dijumpai."`
6. Duplicate: a row with same `institutionId`, `bankId`, `accountNumber` and `status <> 'rejected'`. Error `"Akaun ini sudah dihantar atau sudah dipaparkan untuk institusi ini."`
7. Upload `evidenceImage` (if any) with `r2Storage.uploadFile`.
8. Insert with `status: "pending"`, `submittedBy: user.id`. On Postgres error code `23505` (race with the unique index), delete the uploaded image (best effort) and return the step 6 error.
9. `logBankAccountSubmission` inside `try/catch` (log failure, don't fail the action).
10. `revalidateTag("bank-accounts", "max")`. Success message: `"Terima kasih! Maklumat akaun bank dihantar untuk semakan admin."`

- [ ] **Step 1: Implement** `logBankAccountSubmission` and `submitBankAccount` as above.
- [ ] **Step 2: Run** `bun run type-check && bun run check`. Expected: no errors.
- [ ] **Step 3: Commit** `feat(bank-account): add submission server action`.

(The UI in Task 4 is how this gets exercised end to end. Manual checks are listed there.)

---

### Task 4: Submit dialog

**Files:**

- Create: `components/institution/bank-account-section.tsx`

**Interfaces:**

- Consumes: `submitBankAccount`, `SubmitBankAccountState` (Task 3), `selectableBanks` (Task 1), `useAuth()`
- Produces: `export function BankAccountSection({ institutionId, institutionName, accounts }: { institutionId: number; institutionName: string; accounts: PublicBankAccount[] })`. In this task `accounts` is accepted but only the submit part is built. Task 5 adds the list and defines `PublicBankAccount`; until then, type the prop inline as `{ id: number }[]`.

**Behaviour:**

- Section heading `"Akaun bank"`. Button `"Hantar maklumat akaun bank"`. Signed out: the button links to `/auth`. Signed in: opens a `Dialog`.
- Form uses `useActionState(submitBankAccount, { status: "idle" })` with fields: bank (combobox from `popover` + `command`, one `CommandItem` per `selectableBanks` entry with `keywords={bank.aliases}`, value submitted via a hidden `bankId` input), `accountNumber` (`inputMode="numeric"`), `accountHolder`, `purpose` (placeholder `"cth. Tabung pembangunan"`), `evidenceUrl`, `evidenceImage` (`type="file" accept="image/*"`), hidden `institutionId`, and a hidden honeypot `website` styled like the one in `report-qr-button.tsx`.
- Helper text under evidence: `"Pautan ke laman web atau media sosial rasmi institusi, atau gambar papan derma rasmi."`
- Show `fieldErrors` under each field. On success: toast the message, close and reset the form.

- [ ] **Step 1: Implement** the component, and render it temporarily in `app/[institution]/[slug]/page-client.tsx` under `InstitutionQrPanel` with `accounts={[]}` (Task 5 swaps in real data).
- [ ] **Step 2: Run** `bun run type-check && bun run check`. Expected: no errors.
- [ ] **Step 3: Manual check on `bun dev` against the dev DB**, signed in as a non-admin:
  - submit with URL evidence: success toast, row in `bank_accounts` with `status = 'pending'`
  - submit the same bank + number again: duplicate error
  - set that row to `rejected` in the DB, submit again: success
  - submit with image only: `evidence_image` is an R2 URL
  - no evidence: error under the URL field
  - fourth submission inside 24h: limit error
  - search `"Malayan"` in the bank picker: Maybank and Maybank Islamic show
- [ ] **Step 4: Commit** `feat(bank-account): add submit dialog on institution page`.

---

### Task 5: Public display and MCP

**Files:**

- Modify: `lib/queries/public-institution.ts`, `lib/queries/public-institution.test.js`, `lib/queries/institutions.ts`, `components/institution/bank-account-section.tsx`, `app/[institution]/[slug]/page-client.tsx`, `app/api/[transport]/route.ts`

**Interfaces:**

- Produces:
  - `export type PublicBankAccount = { id: number; bankId: string; bankName: string; accountNumber: string; accountHolder: string; purpose: string | null }`
  - `PublicInstitutionDetails` gains `bankAccounts: PublicBankAccount[]`
  - `toPublicInstitutionDetails` maps `bankAccounts` field by field (allowlist), so extra keys on input rows are dropped

**Behaviour:**

- `getInstitutionBySlugInternal`: after finding the institution, select approved accounts (`status = 'approved'`, ordered by `createdAt` asc) and build `bankName` via `getBank(bankId)?.name ?? bankId`. Bump `INSTITUTIONS_CACHE_VERSION` from `"v4"` to `"v5"` because the cached shape changes.
- `BankAccountSection` list: per account show bank name, account number in `font-mono` grouped in 4s for reading (copy the raw string), holder, purpose if any, and a copy button (`navigator.clipboard.writeText`, toast `"Nombor akaun disalin"`; if clipboard is unavailable, toast an error and leave the number selectable). Under the list, one reminder line: `"Sahkan nama penerima dalam aplikasi bank anda sebelum memindahkan wang."` With no accounts, show only the submit button and one line: `"Tiada akaun bank disahkan lagi."`
- `page-client.tsx`: pass `institution.bankAccounts`.
- MCP `get_institution`: add `bankAccounts` (same `PublicBankAccount` shape, approved only) to the response and append `", and verified bank accounts"` to the tool description. `/api/institutions` (list) stays unchanged.

- [ ] **Step 1: Write failing tests** in `public-institution.test.js`:
  - details input with `bankAccounts: [{ id: 1, bankId: "bank-islam", bankName: "Bank Islam", accountNumber: "0012", accountHolder: "Masjid", purpose: null, submittedBy: "u1", evidenceUrl: "https://x", adminNotes: "n", status: "approved" }]` returns exactly the six `PublicBankAccount` keys
  - existing private-field tests still pass with `bankAccounts: []`
- [ ] **Step 2: Run** `bun test lib/queries/public-institution.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** the type, the allowlist, the query, the list UI, the page wiring, and the MCP change.
- [ ] **Step 4: Run** `bun test && bun run type-check && bun run check`. Expected: PASS.
- [ ] **Step 5: Manual check:** approve one dev row via SQL, then clear `.next/cache` and restart `bun dev` so the cached slug query refetches. The account shows with a working copy button. A pending row on the same institution does not show. MCP `get_institution` for that slug returns only the approved account.
- [ ] **Step 6: Commit** `feat(bank-account): show approved accounts on institution page and MCP`.

---

### Task 6: Admin moderation

**Files:**

- Create: `lib/features/bank-account/admin-actions.ts`, `app/(admin)/admin/bank-accounts/page.tsx`, `app/(admin)/admin/bank-accounts/bank-accounts-table.tsx`, `app/(admin)/admin/bank-accounts/_lib/queries.ts`
- Modify: `components/layout/app-sidebar.tsx`, `components/layout/nav-institutions.tsx` (add `Landmark` to `iconMap`), `components/layout/sidebar-badges.tsx`

**Interfaces:**

- Consumes: `bankAccountReviewSchema`, `bankAccounts`, `getBank`, `requireAdminSession`
- Produces:
  ```ts
  export type BankAccountReviewState =
  	| { status: "idle" }
  	| { status: "success" }
  	| { status: "error"; message: string };
  export async function approveBankAccount(
  	prev: BankAccountReviewState,
  	formData: FormData,
  ): Promise<BankAccountReviewState>;
  export async function rejectBankAccount(formData: FormData): Promise<void>;
  // _lib/queries.ts
  export async function getPendingBankAccountsCount(): Promise<number>; // unstable_cache, tags ["bank-accounts"], revalidate 60
  export const BANK_ACCOUNTS_PAGE_SIZE = 50;
  export async function getBankAccounts(
  	status: BankAccountStatus,
  	beforeId?: number,
  ): Promise<BankAccountRow[]>;
  ```
  `BankAccountRow`: account fields + `institutionName`, `institutionSlug`, `institutionCategory`, `submitterName`, `submitterEmail`, `evidenceUrl`, `evidenceImage`, `adminNotes`, `createdAt`, `reviewedAt`.

**Behaviour:**

- `approveBankAccount`: `requireAdminSession`, parse with `bankAccountReviewSchema`, update the edited fields + `status: "approved"`, `reviewedBy`, `reviewedAt`, `adminNotes`, `WHERE id = ? AND status = 'pending'`. Unique violation `23505`: error `"Akaun yang sama sudah diluluskan untuk institusi ini."` No row updated: error `"Rekod ini sudah disemak oleh admin lain."`
- `rejectBankAccount`: `WHERE id = ? AND status IN ('pending', 'approved')`, so admins can also unpublish an outdated approved account. Sets `adminNotes` from the form.
- Both revalidate `"bank-accounts"` and `"institutions"` with `"max"`, plus `revalidatePath("/admin/bank-accounts")`.
- Page: copy the structure of `app/(admin)/admin/reports/page.tsx` (status tabs `Menunggu` / `Diluluskan` / `Ditolak`, `?status=` and `?before=` paging). Title `"Akaun Bank"`.
- Table: per row show institution (link to public page), evidence (link and image thumbnail opening full size in a new tab), submitter, date. Pending rows render an inline form (client component using `useActionState(approveBankAccount, ...)`) prefilled with bank (select over all `banks`), number, holder, purpose, notes, and buttons `Luluskan` / `Tolak`. Approved rows show `Tolak` (unpublish) with a notes field.
- Sidebar: item `{ name: "Akaun Bank", url: "/admin/bank-accounts", icon: "Landmark" }` after "Laporan QR", with a pending-count badge wired the same way `/admin/reports` gets its badge.

- [ ] **Step 1: Implement** actions, queries, page, table, sidebar.
- [ ] **Step 2: Run** `bun run type-check && bun run check`. Expected: no errors.
- [ ] **Step 3: Manual check** as admin on dev:
  - approve a pending row after editing the holder name: page shows the edited name
  - approve a second pending row whose number you edit to match an approved one: friendly duplicate error, row stays pending
  - open the same pending row in two tabs, approve in one, reject in the other: second shows "sudah disemak"
  - reject an approved row: it disappears from the public page
  - non-admin hitting `/admin/bank-accounts`: blocked by the admin layout
- [ ] **Step 4: Commit** `feat(bank-account): add admin moderation page`.

---

### Task 7: Report wrong bank details

**Files:**

- Modify: `lib/features/qr-report/reasons.ts`, `lib/features/qr-report/validations.ts`, `lib/features/qr-report/validations.test.ts`, `app/api/reports/route.ts`, `components/institution/report-qr-button.tsx`, `components/institution/bank-account-section.tsx`, `app/(admin)/admin/reports/_lib/queries.ts`, `app/(admin)/admin/reports/reports-table.tsx`

**Interfaces:**

- Consumes: `qrReports.bankAccountId` (Task 2), `PublicBankAccount` (Task 5)
- Produces:
  - `qrReportReasons` gains `"akaun_bank_salah"` with label `"Maklumat akaun bank tidak tepat atau sudah lapuk"`
  - `institutionReportReasons` = the existing five; `bankAccountReportReasons = ["akaun_bank_salah", "lain_lain"] as const`
  - `qrReportSchema` gains `bankAccountId: z.number().int().positive().optional()`
  - `ReportQrButton` gains optional prop `bankAccount?: { id: number; label: string }`
  - `QrReportRow` gains `bankAccountLabel: string | null`

**Behaviour:**

- `ReportQrButton`: without `bankAccount`, it lists `institutionReportReasons` (unchanged look). With it, the title reads `"Laporkan akaun bank"`, the description names `label`, reasons are `bankAccountReportReasons`, and the body includes `bankAccountId`.
- `/api/reports`: when `bankAccountId` is set, verify the account belongs to `institutionId` and is `approved`, else 404 `"Akaun bank tidak dijumpai."` Include `bankAccountId` in the advisory lock key and in the duplicate check (`eq` when set, `isNull` when not), and insert it.
- `BankAccountSection`: each account row gets `<ReportQrButton institutionId institutionName bankAccount={{ id, label: \`${bankName} ${accountNumber}\` }} />`.
- Admin reports: left join `bankAccounts`, `bankAccountLabel` = `"<bank name> <account number>"`. When present, show it in the row with a link to `/admin/bank-accounts?status=approved`.

- [ ] **Step 1: Write failing tests** in `validations.test.ts`: accepts `{ institutionId: 1, reason: "akaun_bank_salah", bankAccountId: 3 }`; rejects `bankAccountId: 0`; existing cases still pass.
- [ ] **Step 2: Run** `bun test lib/features/qr-report`. Expected: FAIL on the new cases.
- [ ] **Step 3: Implement** the changes above.
- [ ] **Step 4: Run** `bun test && bun run type-check && bun run check`. Expected: PASS.
- [ ] **Step 5: Manual check:** report an approved account from the public page. The report shows in `/admin/reports` with the account label. The same report again inside 24h returns `duplicate`. The normal QR report dialog still lists only the original five reasons.
- [ ] **Step 6: Commit** `feat(bank-account): allow reporting incorrect bank details`.

---

### Task 8: Pilot seed script

**Files:**

- Create: `scripts/seed-pilot-bank-accounts.ts`
- Modify: `package.json` (add `"db:seed-pilot-bank-accounts": "bun scripts/seed-pilot-bank-accounts.ts"`)

**Interfaces:**

- Consumes: `bankAccounts`, `institutions`, `BankId`

**Data** (from the issue's pilot comment; all rows `status: "pending"`, `submittedBy: null`, `adminNotes: "Pilot #599. Confirm with institution before approving."`):

| Lookup                                      | bankId          | accountNumber    | accountHolder                           | evidenceUrl                             |
| ------------------------------------------- | --------------- | ---------------- | --------------------------------------- | --------------------------------------- |
| slug `masjid-jamek-sultan-abdul-aziz`       | `bank-islam`    | `12047010001542` | `Tetuan Masjid Jamek Sultan Abdul Aziz` | `https://mjsaapj.my/sumbangan/`         |
| slug `masjid-dato-haji-kamaruddin`          | `maybank`       | `564306229715`   | `MASJID DATO HJ KAMARUDDIN`             | `https://mdhk.mosq.io/`                 |
| slug `masjid-nurul-ehsan`                   | `bank-muamalat` | `12050002269717` | `Masjid Nurul Ehsan`                    | `https://infaq.masjidpro.my/mosques/5`  |
| slug `masjid-al-mujahideen-damansara-utama` | `rhb-bank`      | `26234400001614` | `Masjid Al-mujahideen`                  | `https://infaq.masjidpro.my/mosques/75` |
| name ilike `%al-husna%`, state `Selangor`   | `maybank`       | `562311100157`   | `MASJID AL HUSNA BANDAR SUNWAY`         | `https://masjid-al-husna.mosq.io/`      |
| same as above                               | `bank-islam`    | `12065010038460` | `Infaq Pembangunan MAHBS`               | `https://masjid-al-husna.mosq.io/`      |

The last row's `adminNotes` also says `"Exact bank beneficiary to confirm."` The Nurul Ehsan and Al-Mujahideen rows add `"MasjidPro source, confirm independently."`

**Behaviour:**

- Dry run by default: print each row as `found <institution id> / skipped (<reason>)` and what would be inserted. `--apply` writes.
- A lookup is used only if it matches exactly one **approved** institution. Zero or several: skip and print why (the Al-Husna lookup may match nothing).
- Insert with `.onConflictDoNothing()` so reruns are safe; print inserted vs already-present counts.

- [ ] **Step 1: Implement** the script and the `package.json` entry.
- [ ] **Step 2: Run** `bun run db:seed-pilot-bank-accounts` (dry run) against dev. Expected: one line per row, no writes.
- [ ] **Step 3: Run** with `--apply` against **dev only**, then again. Expected: second run reports 0 inserted. Rows show under `Menunggu` in `/admin/bank-accounts`.
- [ ] **Step 4: Run** `bun run type-check && bun run check`. Expected: no errors.
- [ ] **Step 5: Commit** `chore(bank-account): add pilot bank account seed script`.

---

## Acceptance criteria map

| Issue criterion                                                      | Task                                         |
| -------------------------------------------------------------------- | -------------------------------------------- |
| Submit bank details for an existing institution without a new QR     | 3, 4                                         |
| Pending/unapproved details not public                                | 2 (status), 5 (filter + allowlist test)      |
| Moderators verify evidence and approve/reject                        | 6                                            |
| Approved details shown with copy, or alone where no QR               | 5                                            |
| Existing QR entries unaffected; duplicates and invalid input handled | 2, 3, 7                                      |
| Report incorrect/outdated details                                    | 7                                            |
| Multiple accounts per institution                                    | 2 (unique on bank + number, not institution) |

**Out of scope:** payment processing, automatic account verification, bank logos/BIC/PayNet codes, Telegram review-bot buttons, "Other" bank requests, bank accounts in `/api/institutions` list and embeds.
