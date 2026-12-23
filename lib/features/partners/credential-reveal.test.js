import { expect, test } from "bun:test";
import { createCredentialFormAction } from "./credential-reveal";

test("credential actions send only the current form and clear the prior reveal before another request", async () => {
	const sample = "test-only-reveal";
	const payloads = [];
	let reveal = null;
	let message;
	const action = createCredentialFormAction(
		async (...args) => {
			expect(reveal).toBeNull();
			payloads.push(args.map((arg) => [...arg.entries()]));
			return payloads.length === 1
				? { message: "Issued", token: sample }
				: { message: "Revoked" };
		},
		(value) => {
			reveal = value;
		},
		(value) => {
			message = value;
		},
	);
	const issue = new FormData();
	issue.set("event", "issued");
	await action(issue);
	expect(reveal).toBe(sample);
	expect(message).toBe("Issued");

	const revoke = new FormData();
	revoke.set("event", "revoked");
	await action(revoke);
	expect(reveal).toBeNull();
	expect(message).toBe("Revoked");
	expect(payloads).toEqual([[[["event", "issued"]]], [[["event", "revoked"]]]]);
});

test("a failed follow-up clears a previous reveal", async () => {
	let reveal = "old-test-reveal";
	let message;
	const action = createCredentialFormAction(
		async () => {
			throw new Error("offline");
		},
		(value) => {
			reveal = value;
		},
		(value) => {
			message = value;
		},
	);
	await action(new FormData());
	expect(reveal).toBeNull();
	expect(message).toContain("could not be changed");
});
