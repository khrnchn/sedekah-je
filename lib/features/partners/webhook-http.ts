import { createHmac } from "node:crypto";
import { lookup } from "node:dns/promises";
import { request } from "node:https";
import { BlockList, isIP } from "node:net";

const blocked = new BlockList();
for (const [address, prefix] of [
	["0.0.0.0", 8],
	["10.0.0.0", 8],
	["100.64.0.0", 10],
	["127.0.0.0", 8],
	["169.254.0.0", 16],
	["172.16.0.0", 12],
	["192.0.0.0", 24],
	["192.0.2.0", 24],
	["192.88.99.0", 24],
	["192.168.0.0", 16],
	["198.18.0.0", 15],
	["198.51.100.0", 24],
	["203.0.113.0", 24],
	["224.0.0.0", 3],
	["168.63.129.16", 32],
] as const)
	blocked.addSubnet(address, prefix);
for (const [address, prefix] of [
	["2001::", 23],
	["2001:db8::", 32],
	["2002::", 16],
	["3fff::", 20],
] as const)
	blocked.addSubnet(address, prefix, "ipv6");
const globalIpv6 = new BlockList();
globalIpv6.addSubnet("2000::", 3, "ipv6");

export function deriveWebhookSecret(
	master: string | undefined,
	partnerId: string,
	seed: string,
) {
	if (!master || !/^[0-9a-fA-F]{64}$/.test(master))
		throw new Error("Partner webhook signing is not configured");
	return createHmac("sha256", Buffer.from(master, "hex"))
		.update(`sedekah-partner-webhook-v1:${partnerId}:${seed}`)
		.digest("base64url");
}

export async function resolveWebhookTarget(
	value: string,
	resolve = (host: string) => lookup(host, { all: true }),
	signal = AbortSignal.timeout(4000),
) {
	const url = URL.parse(value);
	const invalid = new Error("Invalid webhook destination");
	if (
		!url ||
		url.protocol !== "https:" ||
		url.port ||
		url.username ||
		url.password ||
		url.hash ||
		!/^https:\/\/[^/@\\?#]+(?:[/?#]|$)/i.test(value)
	)
		throw invalid;

	const host = url.hostname.replace(/^\[|\]$/g, "");
	const family = isIP(host);
	if (
		!family &&
		(!host.includes(".") ||
			/(?:^|\.)(?:localhost|local|internal)\.?$/i.test(host))
	)
		throw invalid;

	signal.throwIfAborted();
	const addresses = family
		? [{ address: host, family }]
		: await new Promise<Awaited<ReturnType<typeof resolve>>>(
				(resolveResult, reject) => {
					const abort = () => reject(signal.reason);
					signal.addEventListener("abort", abort, { once: true });
					void Promise.resolve()
						.then(() => resolve(host))
						.then(resolveResult, reject)
						.finally(() => signal.removeEventListener("abort", abort));
				},
			);
	if (
		!addresses.length ||
		addresses.some(
			({ address, family }) =>
				isIP(address) !== family ||
				(family === 4
					? blocked.check(address)
					: !globalIpv6.check(address, "ipv6") ||
						blocked.check(address, "ipv6")),
		)
	)
		throw invalid;
	return { url, host, address: addresses[0].address };
}

export async function sendWebhook(
	value: string,
	body: string,
	secret: string,
	resolve?: Parameters<typeof resolveWebhookTarget>[1],
	post = request,
) {
	const controller = new AbortController();
	const { signal } = controller;
	const timeout = setTimeout(
		() => controller.abort(new Error("Webhook deadline exceeded")),
		4000,
	);
	try {
		const { url, host, address } = await resolveWebhookTarget(
			value,
			resolve,
			signal,
		);
		const timestamp = Math.floor(Date.now() / 1000).toString();
		const signature = createHmac("sha256", secret)
			.update(`${timestamp}.`)
			.update(body)
			.digest("hex");

		return await new Promise<number>((resolveStatus, reject) => {
			// Connect to the checked address and preserve the original HTTPS identity.
			const abort = () => {
				req.destroy();
				reject(signal.reason);
			};
			const req = post(
				{
					hostname: address,
					servername: isIP(host) ? "" : host,
					port: 443,
					path: url.pathname + url.search,
					method: "POST",
					agent: false,
					rejectUnauthorized: true,
					signal,
					headers: {
						host: url.host,
						"content-type": "application/json",
						"content-length": Buffer.byteLength(body),
						"x-sedekah-timestamp": timestamp,
						"x-sedekah-signature": `sha256=${signature}`,
					},
				},
				(response) => {
					signal.removeEventListener("abort", abort);
					resolveStatus(response.statusCode ?? 0);
					response.destroy();
				},
			);
			req.once("error", (error) => {
				signal.removeEventListener("abort", abort);
				reject(error);
			});
			// Bun's HTTPS client can ignore the AbortSignal passed to request.
			signal.addEventListener("abort", abort, { once: true });
			if (signal.aborted) abort();
			else req.end(body);
		});
	} finally {
		clearTimeout(timeout);
	}
}
