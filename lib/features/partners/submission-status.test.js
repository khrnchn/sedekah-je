import { expect, test } from "bun:test";
import { catalogScope, submissionScope } from "./scopes";
import { createSubmissionStatusHandler } from "./submission-status";

const request = new Request("http://localhost", {
	headers: { Authorization: "Bearer fixture" },
});
const params = (id) => ({ params: Promise.resolve({ id }) });

test("authenticates and rate limits by partner before looking up the submission", async () => {
	let scope;
	let remaining = false;
	const handler = createSubmissionStatusHandler({
		authenticate: async (header) =>
			header === "Bearer fixture" && scope
				? { partnerId: "partner", scopes: [scope] }
				: null,
		consume: async (partnerId) => {
			expect(partnerId).toBe("partner");
			return remaining;
		},
		load: async () => {
			throw new Error("offline");
		},
	});
	for (const [keyScope, quota, status] of [
		[undefined, false, 401],
		[catalogScope, false, 403],
		[submissionScope, false, 429],
		[submissionScope, true, 503],
	]) {
		scope = keyScope;
		remaining = quota;
		const response = await handler(request, params("42"));
		expect(response.status).toBe(status);
		expect(response.headers.get("cache-control")).toBe("no-store");
	}
});

test("projects each review status and returns identical 404s for inaccessible IDs", async () => {
	let status = "pending";
	const reviewedAt = "2026-12-24T12:00:00.000Z";
	const handler = createSubmissionStatusHandler({
		authenticate: async () => ({
			partnerId: "partner",
			scopes: [submissionScope],
		}),
		consume: async () => true,
		load: async (id, partnerId) => {
			expect(partnerId).toBe("partner");
			return id === 42
				? {
						id,
						status,
						reviewedAt: status === "pending" ? null : new Date(reviewedAt),
						category: "mosque",
						slug: "masjid-amanah",
						adminNotes: "private",
						reviewedBy: "private",
						contributorId: "private",
					}
				: undefined;
		},
	});
	for (const id of ["41", "garbage", "0", "2147483648"]) {
		const response = await handler(request, params(id));
		expect(response.status).toBe(404);
		expect(response.headers.get("cache-control")).toBe("no-store");
		expect(await response.json()).toEqual({ error: "Submission not found" });
	}
	for (status of ["pending", "approved", "rejected"]) {
		const response = await handler(request, params("42"));
		expect(response.status).toBe(200);
		expect(response.headers.get("cache-control")).toBe("no-store");
		expect(await response.json()).toEqual({
			id: 42,
			status,
			reviewedAt: status === "pending" ? null : reviewedAt,
			...(status === "approved"
				? { url: "https://sedekah.je/masjid/masjid-amanah" }
				: {}),
		});
	}
});
