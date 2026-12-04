/**
 * Seed the pilot bank account submissions from issue #599.
 *
 * Usage:
 *   bun scripts/seed-pilot-bank-accounts.ts           # dry run
 *   bun scripts/seed-pilot-bank-accounts.ts --apply   # write
 *
 * Every row is inserted as `pending` with no submitter. Reruns are safe.
 */

import { and, eq, ilike } from "drizzle-orm";
import { db } from "@/db";
import { bankAccounts, institutions } from "@/db/schema";
import type { BankId } from "@/lib/banks";

const BASE_NOTES = "Pilot #599. Confirm with institution before approving.";

type Lookup =
	| { kind: "slug"; slug: string }
	| { kind: "name-state"; name: string; state: string };

type PilotRow = {
	label: string;
	lookup: Lookup;
	bankId: BankId;
	accountNumber: string;
	accountHolder: string;
	evidenceUrl: string;
	extraNotes?: string;
};

const rows: PilotRow[] = [
	{
		label: "Masjid Jamek Sultan Abdul Aziz",
		lookup: { kind: "slug", slug: "masjid-jamek-sultan-abdul-aziz" },
		bankId: "bank-islam",
		accountNumber: "12047010001542",
		accountHolder: "Tetuan Masjid Jamek Sultan Abdul Aziz",
		evidenceUrl: "https://mjsaapj.my/sumbangan/",
	},
	{
		label: "Masjid Dato' Haji Kamaruddin",
		lookup: { kind: "slug", slug: "masjid-dato-haji-kamaruddin" },
		bankId: "maybank",
		accountNumber: "564306229715",
		accountHolder: "MASJID DATO HJ KAMARUDDIN",
		evidenceUrl: "https://mdhk.mosq.io/",
	},
	{
		label: "Masjid Nurul Ehsan",
		lookup: { kind: "slug", slug: "masjid-nurul-ehsan" },
		bankId: "bank-muamalat",
		accountNumber: "12050002269717",
		accountHolder: "Masjid Nurul Ehsan",
		evidenceUrl: "https://infaq.masjidpro.my/mosques/5",
		extraNotes: "MasjidPro source, confirm independently.",
	},
	{
		label: "Masjid Al-Mujahideen, Damansara Utama",
		lookup: { kind: "slug", slug: "masjid-al-mujahideen-damansara-utama" },
		bankId: "rhb-bank",
		accountNumber: "26234400001614",
		accountHolder: "Masjid Al-mujahideen",
		evidenceUrl: "https://infaq.masjidpro.my/mosques/75",
		extraNotes: "MasjidPro source, confirm independently.",
	},
	{
		label: "Masjid Al-Husna (Maybank)",
		lookup: { kind: "name-state", name: "%al-husna%", state: "Selangor" },
		bankId: "maybank",
		accountNumber: "562311100157",
		accountHolder: "MASJID AL HUSNA BANDAR SUNWAY",
		evidenceUrl: "https://masjid-al-husna.mosq.io/",
	},
	{
		label: "Masjid Al-Husna (Bank Islam)",
		lookup: { kind: "name-state", name: "%al-husna%", state: "Selangor" },
		bankId: "bank-islam",
		accountNumber: "12065010038460",
		accountHolder: "Infaq Pembangunan MAHBS",
		evidenceUrl: "https://masjid-al-husna.mosq.io/",
		extraNotes: "Exact bank beneficiary to confirm.",
	},
];

async function findInstitution(lookup: Lookup) {
	const where =
		lookup.kind === "slug"
			? and(
					eq(institutions.slug, lookup.slug),
					eq(institutions.status, "approved"),
				)
			: and(
					ilike(institutions.name, lookup.name),
					eq(institutions.state, lookup.state),
					eq(institutions.status, "approved"),
				);

	return db
		.select({ id: institutions.id, name: institutions.name })
		.from(institutions)
		.where(where)
		.limit(2);
}

async function seed() {
	const apply = process.argv.includes("--apply");
	let inserted = 0;
	let alreadyPresent = 0;
	let skipped = 0;

	console.log(`Mode: ${apply ? "apply" : "dry run"}`);

	for (const row of rows) {
		const matches = await findInstitution(row.lookup);

		if (matches.length !== 1) {
			const reason =
				matches.length === 0
					? "no approved institution matched"
					: `${matches.length} approved institutions matched`;
			console.log(`${row.label}: skipped (${reason})`);
			skipped += 1;
			continue;
		}

		const institution = matches[0];
		const adminNotes = row.extraNotes
			? `${BASE_NOTES} ${row.extraNotes}`
			: BASE_NOTES;

		console.log(
			`${row.label}: found ${institution.id} / ${apply ? "insert" : "would insert"} ${row.bankId} ${row.accountNumber} ${row.accountHolder}`,
		);

		if (!apply) {
			continue;
		}

		const result = await db
			.insert(bankAccounts)
			.values({
				institutionId: institution.id,
				bankId: row.bankId,
				accountNumber: row.accountNumber,
				accountHolder: row.accountHolder,
				evidenceUrl: row.evidenceUrl,
				status: "pending",
				submittedBy: null,
				adminNotes,
			})
			.onConflictDoNothing()
			.returning({ id: bankAccounts.id });

		if (result.length) {
			inserted += 1;
		} else {
			alreadyPresent += 1;
		}
	}

	if (apply) {
		console.log(
			`Done. Inserted ${inserted}, already present ${alreadyPresent}, skipped ${skipped}.`,
		);
	} else {
		console.log(`Dry run complete. Would skip ${skipped} unmatched lookups.`);
	}
}

seed()
	.then(() => {
		process.exit(0);
	})
	.catch((error) => {
		console.error("Seed failed:", error);
		process.exit(1);
	});
