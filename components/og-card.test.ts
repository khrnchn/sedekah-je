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
			location: "Kepala Batas, Pulau Pinang",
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

test("daily card advances the progress strip and preserves the QR through Syawal", async () => {
	const qrContent = "https://fixture.invalid/ramadan";
	for (const campaign of [
		{ day: 12, syawal: false },
		{ day: 30, syawal: true },
	]) {
		const data = await pixels(
			await institutionOgImage({
				name: "Masjid Contoh",
				payment: "duitnow",
				campaign,
				qrContent,
			}),
		);
		assert.equal(jsQR(data, 1200, 630)?.data, qrContent);
		const lit = Array.from(
			{ length: 30 },
			(_, i) => data[(338 * 1200 + 70 + i * 19) * 4 + 1] > 210,
		);
		assert.deepEqual(
			lit,
			Array.from({ length: 30 }, (_, i) => i < campaign.day),
		);
	}
});
