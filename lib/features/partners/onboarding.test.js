import { expect, test } from "bun:test";
import { requestVerification } from "./onboarding";
import { catalogScope } from "./scopes";

const application = {
	organization: " Test Org ",
	app: " Example App ",
	website: "https://Example.org/",
	email: " TEAM@example.org ",
	useCase: "Display the directory in our app",
	monthlyVolume: "1000",
	scopes: [catalogScope],
};

test("validates and normalizes applications before storing a hashed email challenge", async () => {
	const calls = [];
	const result = await requestVerification(application, {
		discard: async () => {
			throw new Error("unexpected discard");
		},
		async stage(input, digest) {
			expect(input.email).toBe("team@example.org");
			expect(input.organization).toBe("Test Org");
			expect(input.website).toBe("https://example.org/");
			expect(input.monthlyVolume).toBe(1000);
			calls.push(digest);
			return "stored";
		},
		async send(email, code) {
			expect(email).toBe("team@example.org");
			expect(code).toMatch(/^[A-Za-z0-9_-]{22}$/);
			expect(calls[0]).not.toBe(code);
			calls.push("sent");
			return "accepted";
		},
	});
	expect(result).toBe("check-email");
	expect(calls).toHaveLength(2);
});

test("rejects invalid URLs, volume, and scopes and never sends for duplicate or limited applications", async () => {
	let sends = 0;
	const send = async () => {
		sends++;
		return "accepted";
	};
	const discard = async () => {
		throw new Error("unexpected discard");
	};
	for (const patch of [
		{ website: "https://user:pass@example.com" },
		{ website: "javascript:alert(1)" },
		{ monthlyVolume: "1.5" },
		{ scopes: ["institutions:submit"] },
	]) {
		expect(
			await requestVerification(
				{ ...application, ...patch },
				{
					stage: async () => {
						throw new Error("unexpected storage");
					},
					send,
					discard,
				},
			),
		).toBe("invalid");
	}
	expect(
		await requestVerification(application, {
			stage: async () => "duplicate",
			send,
			discard,
		}),
	).toBe("check-email");
	expect(
		await requestVerification(application, {
			stage: async () => "limited",
			send,
			discard,
		}),
	).toBe("limited");
	expect(sends).toBe(0);
});

test("verification submits only a valid code digest and rejects replay", async () => {
	const { verifyApplication, digestSecret } = await import("./onboarding");
	const code = "aaaaaaaaaaaaaaaaaaaaaa";
	let used = false;
	const consume = async (digest) => {
		expect(digest).toBe(digestSecret(code));
		if (used) return false;
		used = true;
		return true;
	};
	expect(await verifyApplication("invalid", consume)).toBe(false);
	expect(await verifyApplication(code, consume)).toBe(true);
	expect(await verifyApplication(code, consume)).toBe(false);
});

test("discards the staged challenge only when delivery is definitively rejected", async () => {
	let staged;
	const discarded = [];
	const persistence = {
		stage: async (_input, digest) => {
			staged = digest;
			return "stored";
		},
		discard: async (digest) => {
			discarded.push(digest);
		},
	};
	expect(
		await requestVerification(application, {
			...persistence,
			send: async () => "rejected",
		}),
	).toBe("unavailable");
	expect(discarded).toEqual([staged]);

	await expect(
		requestVerification(application, {
			...persistence,
			send: async () => {
				throw new Error("ambiguous timeout");
			},
		}),
	).rejects.toThrow("ambiguous timeout");
	expect(discarded).toHaveLength(1);
});

test("applicants can request either capability or both and cannot send arbitrary grants", async () => {
	const submission = "submissions:create";
	for (const scopes of [[submission], [catalogScope, submission]]) {
		expect(
			await requestVerification(
				{ ...application, scopes },
				{
					stage: async (input) => {
						expect(input.scopes).toEqual(scopes);
						return "stored";
					},
					send: async () => "accepted",
					discard: async () => {},
				},
			),
		).toBe("check-email");
	}
});
