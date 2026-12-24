import { expect, test } from "bun:test";
import { createHmac } from "node:crypto";
import {
	deriveWebhookSecret,
	resolveWebhookTarget,
	sendWebhook,
} from "./webhook-http";

test("derives a separate signing secret per partner and rotation", () => {
	const master = Buffer.alloc(32, 1).toString("hex");
	const first = deriveWebhookSecret(master, "partner-1", "version-1");
	expect(first).toMatch(/^[A-Za-z0-9_-]{43}$/);
	expect(first).toBe(deriveWebhookSecret(master, "partner-1", "version-1"));
	expect(first).not.toBe(deriveWebhookSecret(master, "partner-2", "version-1"));
	expect(first).not.toBe(deriveWebhookSecret(master, "partner-1", "version-2"));
	expect(() => deriveWebhookSecret("bad", "partner-1", "version-1")).toThrow();
});

test("rejects unsafe URL forms and special-use addresses", async () => {
	for (const url of [
		"http://example.test",
		"https://user:pass@example.test",
		"https://example.test:8443",
		"https://127.1",
		"https://0x7f000001",
		"https://10.0.0.1",
		"https://172.16.0.1",
		"https://192.168.1.1",
		"https://169.254.169.254",
		"https://100.100.100.200",
		"https://168.63.129.16",
		"https://[::1]",
		"https://[::ffff:a00:1]",
		"https://[fe80::1]",
		"https://[fd00:ec2::254]",
		"https://[64:ff9b::a00:1]",
		"https://metadata.google.internal",
	]) {
		await expect(
			resolveWebhookTarget(url, async () => {
				throw new Error("Unexpected DNS lookup");
			}),
		).rejects.toThrow("Invalid webhook destination");
	}
});

test("validates every resolved address and rechecks when sending", async () => {
	const publicAddress = { address: "93.184.216.34", family: 4 };
	const unsafe = { address: "127.0.0.1", family: 4 };
	const url = "https://partner.example.test/reviews";
	const target = await resolveWebhookTarget(url, async () => [publicAddress]);
	expect(target.address).toBe(publicAddress.address);
	await expect(
		resolveWebhookTarget(url, async () => [publicAddress, unsafe]),
	).rejects.toThrow();
	await expect(
		sendWebhook(url, "{}", "fixture", async () => [unsafe]),
	).rejects.toThrow();
});

test("posts the exact signed body to the pinned address and treats redirects as failures", async () => {
	const body = '{"id":"fixture","status":"approved"}';
	let calls = 0;
	const post = (options, callback) => {
		calls++;
		expect(options.hostname).toBe("93.184.216.34");
		expect(options.servername).toBe("partner.example.test");
		expect(options.headers.host).toBe("partner.example.test");
		expect(options.path).toBe("/reviews?source=qr");
		const timestamp = options.headers["x-sedekah-timestamp"];
		expect(options.headers["x-sedekah-signature"]).toBe(
			"sha256=" +
				createHmac("sha256", "fixture")
					.update(timestamp + "." + body)
					.digest("hex"),
		);
		return {
			once: () => {},
			end: (sent) => {
				expect(sent).toBe(body);
				callback({ statusCode: 302, destroy() {} });
			},
		};
	};
	expect(
		await sendWebhook(
			"https://partner.example.test/reviews?source=qr",
			body,
			"fixture",
			async () => [{ address: "93.184.216.34", family: 4 }],
			post,
		),
	).toBe(302);
	expect(calls).toBe(1);
});

test("destroys the request when the deadline expires even if the client ignores its signal", async () => {
	let destroyed = false;
	const post = () => ({
		once() {},
		end() {},
		destroy() {
			destroyed = true;
		},
	});
	await expect(
		sendWebhook("https://93.184.216.34", "{}", "fixture", undefined, post),
	).rejects.toThrow();
	expect(destroyed).toBe(true);
}, 6000);
