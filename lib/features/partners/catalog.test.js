import { expect, test } from "bun:test";
import { createCatalogHandler } from "./catalog";
import { catalogScope, submissionScope } from "./scopes";

const row = {
	id: 1,
	name: "Institution",
	slug: "institution",
	description: null,
	category: "masjid",
	state: "Selangor",
	city: "Shah Alam",
	qrImage: null,
	qrContent: null,
	supportedPayment: null,
	coords: null,
	address: null,
	isVerified: true,
	reviewedAt: new Date("2026-11-02T12:00:00.000Z"),
	socialMedia: {
		website: "https://example.org",
		privateEmail: "secret@example.org",
	},
	contributorId: "private-user",
	adminNotes: "private notes",
	updatedAt: new Date("2026-12-23T00:00:00Z"),
};

test("authorizes and rate limits every request, returning only the public projection", async () => {
	let scope = null;
	let remaining = true;
	let reads = 0;
	const handler = createCatalogHandler({
		authenticate: async () =>
			scope ? { partnerId: "partner", scopes: [scope] } : null,
		consume: async () => remaining,
		load: async () => {
			reads++;
			return [row];
		},
	});
	const request = new Request("http://localhost", {
		headers: { "Accept-Encoding": "gzip" },
	});
	expect((await handler(request)).status).toBe(401);
	scope = submissionScope;
	expect((await handler(request)).status).toBe(403);
	scope = catalogScope;
	remaining = false;
	expect((await handler(request)).status).toBe(429);
	expect(reads).toBe(0);
	remaining = true;
	const responses = await Promise.all([handler(request), handler(request)]);
	expect(responses[0].headers.get("cache-control")).toBe("private, no-store");
	const body = await responses[0].json();
	expect(body.institutions).toHaveLength(1);
	expect(body.institutions[0].updatedAt).toBe("2026-12-23T00:00:00.000Z");
	expect(body.institutions[0].approvedMonth).toBe("2026-11");
	expect(body.institutions[0]).toMatchObject({
		qrImage: null,
		qrContent: null,
		socialMedia: { website: "https://example.org" },
	});
	expect(JSON.stringify(body)).not.toContain("private");
	expect(reads).toBe(2);
	scope = null;
	expect((await handler(request)).status).toBe(401);
});

test("retries a failed snapshot load", async () => {
	let fail = true;
	const handler = createCatalogHandler({
		authenticate: async () => ({
			partnerId: "partner",
			scopes: [catalogScope],
		}),
		consume: async () => true,
		load: async () => {
			if (fail) throw new Error("offline");
			return [row];
		},
	});
	const request = new Request("http://localhost", {
		headers: { "Accept-Encoding": "gzip;q=0, *;q=1" },
	});
	expect((await handler(request)).status).toBe(503);
	fail = false;
	const response = await handler(request);
	expect(response.headers.get("content-encoding")).toBeNull();
	expect((await response.json()).institutions).toHaveLength(1);
});

test("reloads the approved projection after withdrawal and denies a revoked key on the next request", async () => {
	let approved = [row];
	let authorized = true;
	let reads = 0;
	const handler = createCatalogHandler({
		authenticate: async () =>
			authorized ? { partnerId: "partner", scopes: [catalogScope] } : null,
		consume: async () => true,
		load: async () => {
			reads++;
			return approved;
		},
	});
	const request = new Request("http://localhost");
	expect((await (await handler(request)).json()).institutions).toHaveLength(1);
	approved = [];
	expect((await (await handler(request)).json()).institutions).toEqual([]);
	expect(reads).toBe(2);
	authorized = false;
	expect((await handler(request)).status).toBe(401);
	expect(reads).toBe(2);
});

test("leaves HTTP compression to Next so a gzip request still produces plain JSON at the route boundary", async () => {
	const handler = createCatalogHandler({
		authenticate: async () => ({
			partnerId: "partner",
			scopes: [catalogScope],
		}),
		consume: async () => true,
		load: async () => [row],
	});
	const response = await handler(
		new Request("http://localhost", {
			headers: { "Accept-Encoding": "gzip, deflate, br" },
		}),
	);
	expect(response.headers.get("content-encoding")).toBeNull();
	expect((await response.json()).institutions).toHaveLength(1);
});
