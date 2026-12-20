import assert from "node:assert/strict";
import { test } from "node:test";
import { currentQr } from "./current-qr";

test("preview and export request fresh data by ID and reject mismatched or missing QRs", async () => {
	const controller = new AbortController();
	const calls: RequestInit[] = [];
	const responses = [
		Response.json({ id: 2, qrContent: "wrong" }),
		Response.json({ id: 1, qrContent: null, qrImage: null }),
		new Response(null, { status: 404 }),
		Response.json({ id: 1, qrContent: "fresh" }),
	];
	const fetcher = async (url: string, init: RequestInit) => {
		assert.equal(url, "/api/institutions/qr?id=1");
		calls.push(init);
		return responses.shift() as Response;
	};
	const read = () => currentQr(1, controller.signal, fetcher);
	for (let i = 0; i < 3; i++) await assert.rejects(read());
	assert.equal((await read()).qrContent, "fresh");
	assert.equal(calls.length, 4);
	for (const call of calls) {
		assert.equal(call.cache, "no-store");
		assert.equal(call.signal, controller.signal);
	}
});
