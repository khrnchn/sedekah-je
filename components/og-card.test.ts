import assert from "node:assert/strict";
import { test } from "node:test";
import jsQR from "jsqr";
import sharp from "sharp";
import { institutionOgImage } from "./institution/institution-og-image";
import { campaignOgImage, candidateOgImage } from "./voting-og-image";

async function pixels(response: Response) {
	const { data, info } = await sharp(Buffer.from(await response.arrayBuffer()))
		.ensureAlpha()
		.raw()
		.toBuffer({ resolveWithObject: true });
	assert.deepEqual([info.width, info.height], [1200, 630]);
	return new Uint8ClampedArray(data);
}

for (const payment of ["duitnow", "tng", "boost", "toyyibpay"] as const) {
	test(`donation share card preserves the ${payment} QR payload`, async () => {
		const qrContent =
			"https://fixture.invalid/donation/" + "1234567890".repeat(17);
		const image = await institutionOgImage({
			name: "Masjid Contoh",
			tag: "Kepala Batas, Pulau Pinang",
			qrContent,
			payment,
		});
		assert.equal(jsQR(await pixels(image), 1200, 630)?.data, qrContent);
	});
}
test("campaign and candidate share cards render at full size", async () => {
	await pixels(await campaignOgImage());
	await pixels(
		await candidateOgImage({
			name: "Masjid Contoh",
			city: "Kepala Batas",
			state: "Pulau Pinang",
		}),
	);
});
