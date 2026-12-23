import { expect, test } from "bun:test";
import { checkCredential, createCredential } from "./credentials";
import { digestSecret } from "./onboarding";
import { catalogScope } from "./scopes";

test("issues a dedicated expiring key with explicit scope and stores only its digest", () => {
	const now = new Date("2026-12-23T00:00:00Z");
	const credential = createCredential([catalogScope], "30", now);
	expect(credential?.token).toMatch(/^sj_partner_[A-Za-z0-9_-]{43}$/);
	expect(credential?.record.digest).toBe(digestSecret(credential.token));
	expect(credential?.record.expiresAt.toISOString()).toBe(
		"2027-01-22T00:00:00.000Z",
	);
	expect(credential?.record.scopes).toEqual([catalogScope]);
	expect(createCredential(undefined, "30", now)).toBeNull();
	expect(createCredential([catalogScope], "366", now)).toBeNull();
});

test("credential checks are read-only and reject legacy, expired and revoked keys", async () => {
	const now = new Date("2026-12-23T00:00:00Z");
	const credential = createCredential([catalogScope], "1", now);
	let lookups = 0;
	const current = {
		...credential.record,
		partnerId: "partner",
		revokedAt: null,
	};
	const lookup = async (digest) => {
		lookups++;
		expect(digest).toBe(credential.record.digest);
		return current;
	};
	expect(await checkCredential("Bearer taubat_legacy", lookup, now)).toBeNull();
	expect(lookups).toBe(0);
	expect(
		await checkCredential(`Bearer ${credential.token}`, lookup, now),
	).toEqual({
		partnerId: "partner",
		scopes: [catalogScope],
		expiresAt: current.expiresAt,
	});
	expect(
		await checkCredential(
			`Bearer ${credential.token}`,
			lookup,
			current.expiresAt,
		),
	).toBeNull();
	expect(
		await checkCredential(
			`Bearer ${credential.token}`,
			async () => ({ ...current, revokedAt: now }),
			now,
		),
	).toBeNull();
});

test("new credential can carry submission-only or mixed scopes, rejecting empty and duplicate selections", async () => {
	const { submissionScope } = await import("./scopes");
	const now = new Date("2026-12-23T00:00:00Z");
	for (const scopes of [[submissionScope], [catalogScope, submissionScope]]) {
		const credential = createCredential(scopes, "1", now);
		expect(credential?.record.scopes).toEqual(scopes);
		const find = async () => ({
			...credential.record,
			partnerId: "fixture",
			revokedAt: null,
		});
		expect(
			(await checkCredential(`Bearer ${credential.token}`, find, now))?.scopes,
		).toEqual(scopes);
		expect(
			await checkCredential(
				`Bearer ${credential.token}`,
				find,
				credential.record.expiresAt,
			),
		).toBeNull();
		expect(
			await checkCredential(
				`Bearer ${credential.token}`,
				async () => ({ ...(await find()), revokedAt: now }),
				now,
			),
		).toBeNull();
	}
	expect(createCredential([], "1", now)).toBeNull();
	expect(createCredential([catalogScope, catalogScope], "1", now)).toBeNull();
});
