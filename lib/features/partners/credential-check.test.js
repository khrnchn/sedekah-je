import { expect, test } from "bun:test";
import { createCredentialCheckHandler } from "./credential-check";
import { catalogScope } from "./scopes";

test("credential check authenticates before consuming a distributed per-partner quota", async () => {
	let authenticated = null;
	const buckets = [];
	let allowed = true;
	const handler = createCredentialCheckHandler({
		authenticate: async () => authenticated,
		consume: async (partnerId, limit) => {
			buckets.push([partnerId, limit]);
			return allowed;
		},
	});

	const request = new Request("http://local/api/partners/credentials/check");
	expect((await handler(request)).status).toBe(401);
	expect(buckets).toEqual([]);

	authenticated = {
		partnerId: "partner-a",
		scopes: [catalogScope],
		expiresAt: new Date("2030-01-01T00:00:00Z"),
	};
	const valid = await handler(request);
	expect(valid.status).toBe(200);
	expect(valid.headers.get("cache-control")).toBe("private, no-store");
	expect(await valid.json()).toMatchObject({
		valid: true,
		scopes: [catalogScope],
	});
	expect(buckets).toEqual([["partner-a", 60]]);

	allowed = false;
	const limited = await handler(request);
	expect(limited.status).toBe(429);
	expect(limited.headers.get("retry-after")).toBe("3600");
	expect(await limited.json()).toEqual({
		error: "Credential check rate limit exceeded",
	});
});
