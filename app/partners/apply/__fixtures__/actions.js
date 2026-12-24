import { mock } from "bun:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { db } from "@/db";
import { env } from "@/env";

let session = null;
mock.module("@/auth", () => ({
	auth: { api: { getSession: async () => session } },
}));
mock.module("next/headers", () => ({ headers: async () => new Headers() }));

env.MAILERSEND_API_KEY = "fixture";
env.MAILERSEND_FROM_EMAIL = "sender@example.org";
const sent = [];
globalThis.fetch = async (url, { body }) => {
	assert.equal(url, "https://api.mailersend.com/v1/email");
	sent.push(JSON.parse(body));
	return new Response(null, { status: 202 });
};

const rates = new Map();
const applications = [];
const queries = [];
function query(sql, params) {
	queries.push(sql);
	let rows;
	if (sql.startsWith('insert into "partner_rate_limits"')) {
		const [bucket, , limit] = params;
		assert.match(
			bucket,
			/^(?:(apply|verify):user:(alice|bob)|apply:email:[a-f0-9]{64})$/,
		);
		const count = rates.get(bucket) ?? 0;
		rows = count < limit ? [[count + 1]] : [];
		if (rows.length) rates.set(bucket, count + 1);
	} else if (sql.startsWith('insert into "partner_applications"')) {
		const columns = sql.match(/\(([^)]+)\) values/)[1].split(", ");
		const values = sql.match(/values \((.*)\)$/)[1].split(", ");
		const applicantParam = values[columns.indexOf('"applicant_user_id"')];
		const applicant = params[Number(applicantParam.slice(1)) - 1];
		assert.equal(applicant, session.user.id);
		const [dedupe, digest] = params.slice(-2);
		applications.push({
			id: String(applications.length + 1),
			applicant,
			dedupe,
			digest,
		});
		rows = [];
	} else if (
		sql.includes('from "partner_applications"') &&
		sql.includes("for update")
	) {
		assert.match(sql, /"applicant_user_id" = \$\d/);
		const application = applications.find(
			(application) =>
				params.includes(application.digest) &&
				params.includes(application.applicant),
		);
		rows = application ? [[application.id, application.dedupe]] : [];
	} else if (sql.includes('from "partner_applications"')) {
		const application = applications.find(
			(application) =>
				application.pending && params.includes(application.dedupe),
		);
		rows = application ? [[application.id]] : [];
	} else if (sql.includes("pg_advisory_xact_lock")) {
		rows = [];
	} else if (sql.startsWith('update "partner_applications"')) {
		const application = applications.find((application) =>
			params.includes(application.id),
		);
		application.pending = true;
		application.digest = null;
		rows = [[application.id]];
	} else {
		throw new Error(`Unexpected query ${sql}`);
	}

	const result = Promise.resolve(rows);
	result.values = () => result;
	return result;
}
db.$client.unsafe = query;
db.$client.begin = async (callback) => callback({ unsafe: query });

const { submitPartnerApplication, verifyPartnerApplication } =
	await import("../actions");
const application = new FormData();
for (const [name, value] of Object.entries({
	organization: "Test Org",
	app: "Example App",
	website: "https://example.org/",
	email: "contact@example.org",
	useCase: "Display the directory in our app",
	monthlyVolume: "1000",
	scopes: "institutions:catalog:read",
	userId: "bob",
	applicantUserId: "bob",
})) {
	application.set(name, value);
}
const verification = new FormData();
verification.set("code", "aaaaaaaaaaaaaaaaaaaaaa");
verification.set("userId", "alice");
verification.set("applicantUserId", "alice");

assert.equal(
	await submitPartnerApplication("", application),
	"sign-in-required",
);
assert.equal(
	await verifyPartnerApplication("", verification),
	"sign-in-required",
);
assert.equal(queries.length, 0);
assert.equal(sent.length, 0);

session = { user: { id: "alice", email: "alice@example.org" } };
const recipientBucket = `apply:email:${createHash("sha256").update("contact@example.org").digest("hex")}`;
for (let attempt = 0; attempt < 3; attempt++) {
	assert.equal(await submitPartnerApplication("", new FormData()), "invalid");
}
assert.equal(rates.size, 0);
assert.equal(await submitPartnerApplication("", application), "check-email");
assert.equal(sent[0].to[0].email, "contact@example.org");
verification.set("code", sent[0].text.match(/page: ([A-Za-z0-9_-]{22})/)[1]);

session = { user: { id: "bob", email: "bob@example.org" } };
assert.equal(await verifyPartnerApplication("", verification), "invalid-code");
assert.equal(applications[0].pending, undefined);

session = { user: { id: "alice", email: "alice@example.org" } };
assert.equal(await verifyPartnerApplication("", verification), "verified");
assert.equal(await verifyPartnerApplication("", verification), "invalid-code");
for (let attempt = 0; attempt < 3; attempt++) {
	assert.equal(await submitPartnerApplication("", application), "check-email");
}
assert.equal(rates.get("apply:user:alice"), 1);
assert.equal(rates.get(recipientBucket), 1);
assert.equal(sent.length, 1);

application.set("app", "Example App Two");
assert.equal(await submitPartnerApplication("", application), "check-email");
application.set("app", "Example App Three");
assert.equal(await submitPartnerApplication("", application), "check-email");
assert.equal(rates.get("apply:user:alice"), 3);
assert.equal(rates.get(recipientBucket), 3);

application.set("email", "other@example.org");
assert.equal(await submitPartnerApplication("", application), "limited");
assert.equal(sent.length, 3);

const invalidCode = new FormData();
invalidCode.set("code", "bad");
for (let attempt = 0; attempt < 8; attempt++) {
	assert.equal(await verifyPartnerApplication("", invalidCode), "invalid-code");
}
assert.equal(await verifyPartnerApplication("", invalidCode), "limited");

session = { user: { id: "bob", email: "bob@example.org" } };
application.set("app", "Another App");
application.set("email", " CONTACT@example.org ");
assert.equal(await submitPartnerApplication("", application), "limited");
assert.equal(rates.get(recipientBucket), 3);
assert.equal(sent.length, 3);
assert.equal(applications.length, 3);

application.set("email", "other@example.org");
assert.equal(await submitPartnerApplication("", application), "check-email");
assert.equal(sent.length, 4);
assert.equal(
	rates.get(
		`apply:email:${createHash("sha256").update("other@example.org").digest("hex")}`,
	),
	1,
);
verification.set("code", sent[3].text.match(/page: ([A-Za-z0-9_-]{22})/)[1]);
assert.equal(await verifyPartnerApplication("", verification), "verified");
assert.equal(applications[3].pending, true);
