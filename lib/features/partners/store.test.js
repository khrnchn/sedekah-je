import { expect, test } from "bun:test";
import { db } from "@/db";
import { createCredential } from "./credentials";
import { catalogScope, submissionScope } from "./scopes";
import { changePartnerCredential, decidePartnerApplication } from "./store";

const actorId = "admin-fixture";
const applicationId = "2b1a1bdb-4522-4100-8000-2eaebb4da532";
const partnerId = "19464134-bd91-40aa-a10b-7eaebb86091b";
const previousCredentialId = "745873eb-8adb-4fe2-8000-8683156e8458";

// Exercise the real Drizzle query builders with an in-memory driver. No SQL runs.
async function withDriver(steps, task) {
	const client = db.$client;
	const originalBegin = client.begin;
	const originalUnsafe = client.unsafe;
	const events = [];
	client.unsafe = () => {
		throw new Error("Query escaped the transaction");
	};
	client.begin = async (callback) => {
		events.push("begin");
		try {
			const result = await callback({
				unsafe(query, params) {
					const step = steps.shift();
					expect(step).toBeDefined();
					expect(query).toMatch(step.sql);
					if (step.params) expect(params).toEqual(step.params);
					if (step.error) throw new Error("fixture write failure");
					const rows = Promise.resolve(step.rows ?? []);
					rows.values = () => rows;
					return rows;
				},
			});
			events.push("commit");
			return result;
		} catch (error) {
			events.push("rollback");
			throw error;
		}
	};
	try {
		await task(events);
		expect(steps).toHaveLength(0);
	} finally {
		client.begin = originalBegin;
		client.unsafe = originalUnsafe;
	}
}

const adminLock = {
	sql: /from "users".*for share/,
	params: [actorId, "admin", true],
	rows: [[actorId]],
};
const approval = {
	sql: /update "partner_applications".*"verified_at" is not null.*returning/,
	params: [
		"approved",
		applicationId,
		"pending",
		'{"institutions:catalog:read"}',
	],
	rows: [[applicationId]],
};

test("approval requires a verified pending record and creates identity and audit in the same transaction", async () => {
	await withDriver(
		[
			adminLock,
			approval,
			{
				sql: /insert into "partners"/,
				params: ['{"institutions:catalog:read"}', applicationId],
			},
			{
				sql: /insert into "partner_audit"/,
				params: [applicationId, actorId, "approved", null],
			},
		],
		async (events) => {
			expect(
				await decidePartnerApplication(actorId, applicationId, "approved", "", [
					catalogScope,
				]),
			).toBe(true);
			expect(events).toEqual(["begin", "commit"]);
		},
	);
});

test("approval rolls back on audit failure and an unauthorized actor never mutates", async () => {
	await withDriver(
		[
			adminLock,
			approval,
			{ sql: /insert into "partners"/ },
			{ sql: /insert into "partner_audit"/, error: true },
		],
		async (events) => {
			await expect(
				decidePartnerApplication(actorId, applicationId, "approved", "", [
					catalogScope,
				]),
			).rejects.toThrow();
			expect(events).toEqual(["begin", "rollback"]);
		},
	);
	await withDriver([{ ...adminLock, rows: [] }], async () => {
		expect(
			await decidePartnerApplication(actorId, applicationId, "approved", "", [
				catalogScope,
			]),
		).toBe(false);
	});
});

test("rotation locks the identity, rejects a stale request, and audits the replaced key", async () => {
	const credential = createCredential([catalogScope], "30", new Date());
	const steps = [
		adminLock,
		{
			sql: /from "partners".*for no key update/,
			params: [partnerId],
			rows: [[applicationId, [catalogScope]]],
		},
		{
			sql: /from "partner_applications"/,
			params: [applicationId, "approved"],
			rows: [[applicationId]],
		},
		{
			sql: /from "partner_credentials".*"revoked_at" is null/,
			params: [partnerId],
			rows: [[previousCredentialId]],
		},
	];
	await withDriver([...steps], async () => {
		expect(
			await changePartnerCredential(actorId, partnerId, {
				event: "rotated",
				credentialId: credential.record.id,
				credential,
			}),
		).toBe(false);
	});
	await withDriver(
		[
			...steps,
			{
				sql: /update "partner_credentials".*set "revoked_at" = now\(\)/,
				params: [previousCredentialId],
			},
			{
				sql: /insert into "partner_credentials"/,
				params: [
					credential.record.id,
					partnerId,
					credential.record.digest,
					'{"institutions:catalog:read"}',
					credential.record.expiresAt.toISOString(),
				],
			},
			{
				sql: /insert into "partner_audit"/,
				params: [
					applicationId,
					actorId,
					"rotated",
					credential.record.id,
					previousCredentialId,
				],
			},
		],
		async (events) => {
			expect(
				await changePartnerCredential(actorId, partnerId, {
					event: "rotated",
					credentialId: previousCredentialId,
					credential,
				}),
			).toBe(true);
			expect(events).toEqual(["begin", "commit"]);
		},
	);
});

test("approval cannot grant scopes outside the request and requires explicit grants", async () => {
	expect(
		await decidePartnerApplication(actorId, applicationId, "approved", "", []),
	).toBe(false);
	await withDriver(
		[
			adminLock,
			{ sql: /update "partner_applications".*"scopes" @>/, rows: [] },
		],
		async () => {
			expect(
				await decidePartnerApplication(actorId, applicationId, "approved", "", [
					submissionScope,
				]),
			).toBe(false);
		},
	);
});

test("issuance fails if the key omits an approved scope", async () => {
	const credential = createCredential([catalogScope], "30", new Date());
	await withDriver(
		[
			adminLock,
			{
				sql: /from "partners".*for no key update/,
				rows: [[applicationId, [catalogScope, submissionScope]]],
			},
			{ sql: /from "partner_applications"/, rows: [[applicationId]] },
		],
		async () => {
			expect(
				await changePartnerCredential(actorId, partnerId, {
					event: "issued",
					credential,
				}),
			).toBe(false);
		},
	);
});
