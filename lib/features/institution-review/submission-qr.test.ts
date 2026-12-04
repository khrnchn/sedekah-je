import assert from "node:assert/strict";
import { test } from "node:test";
import { BarcodeFormat, QRCodeWriter } from "@zxing/library";
import sharp from "sharp";
import { prepareSubmissionQr } from "./submission-qr";

test("rejects oversized files and non-image uploads", async () => {
	const oversized = new File([new Uint8Array(5 * 1024 * 1024 + 1)], "qr.png", {
		type: "image/png",
	});
	const text = new File(["hello"], "qr.txt", { type: "text/plain" });

	assert.equal((await prepareSubmissionQr(oversized, null)).kind, "invalid");
	assert.equal((await prepareSubmissionQr(text, null)).kind, "invalid");
});

test("a readable QR takes precedence over the submitted text", async () => {
	const matrix = new QRCodeWriter().encode(
		"qr-image-content",
		BarcodeFormat.QR_CODE,
		128,
		128,
		new Map(),
	);
	const pixels = Buffer.alloc(128 * 128);
	for (let y = 0; y < 128; y++) {
		for (let x = 0; x < 128; x++) {
			pixels[y * 128 + x] = matrix.get(x, y) ? 0 : 255;
		}
	}
	const png = await sharp(pixels, {
		raw: { width: 128, height: 128, channels: 1 },
	})
		.png()
		.toBuffer();
	const file = new File([new Uint8Array(png)], "qr.png", { type: "image/png" });

	assert.deepEqual(await prepareSubmissionQr(file, "submitted text"), {
		kind: "prepared",
		buffer: png,
		content: "qr-image-content",
	});
});

test("an image without a QR can use trimmed text but cannot use a file as fallback", async () => {
	const png = await sharp({
		create: { width: 16, height: 16, channels: 3, background: "white" },
	})
		.png()
		.toBuffer();
	const file = new File([new Uint8Array(png)], "blank.png", {
		type: "image/png",
	});

	assert.deepEqual(await prepareSubmissionQr(file, "  scanned on device  "), {
		kind: "prepared",
		buffer: png,
		content: "scanned on device",
	});
	assert.deepEqual(await prepareSubmissionQr(file, file), {
		kind: "prepared",
		buffer: png,
		content: null,
	});
});
