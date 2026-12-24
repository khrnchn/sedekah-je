import { expect, test } from "bun:test";
import { catalogScope, submissionScope } from "./scopes";
import { authorizePartnerSubmission } from "./submission-auth";

test("denies missing, expired or revoked authentication and denies catalog-only keys before quota", async () => {
	let checks = 0;
	const consume = async () => {
		checks++;
		return true;
	};
	expect(
		await authorizePartnerSubmission(null, async () => null, consume),
	).toEqual({ status: 401 });
	expect(
		await authorizePartnerSubmission(
			"Bearer fixture",
			async () => null,
			consume,
		),
	).toEqual({ status: 401 });
	expect(
		await authorizePartnerSubmission(
			"Bearer fixture",
			async () => ({ partnerId: "fixture", scopes: [catalogScope] }),
			consume,
		),
	).toEqual({ status: 403 });
	expect(checks).toBe(0);
});

test("accepts submission-only and mixed keys, with a quota shared by the partner identity", async () => {
	for (const scopes of [[submissionScope], [catalogScope, submissionScope]]) {
		const find = async () => ({ partnerId: "fixture", scopes });
		expect(
			await authorizePartnerSubmission(
				"Bearer fixture",
				find,
				async (id) => id === "fixture",
			),
		).toEqual({ status: 200, partnerId: "fixture" });
		expect(
			await authorizePartnerSubmission(
				"Bearer fixture",
				find,
				async () => false,
			),
		).toEqual({ status: 429 });
	}
});
