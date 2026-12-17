import assert from "node:assert/strict";
import { test } from "node:test";
import { votingShareText } from "./share-text";

test("WhatsApp voting links avoid emoji corrupted by the wa.me redirect", () => {
	const name = "Masjid Al-Muhtadin Damansara Damai";
	for (const [voted, closed] of [
		[true, false],
		[false, false],
		[false, true],
	]) {
		const text = votingShareText(name, "whatsapp", voted, closed);
		assert.doesNotMatch(text, /[🕌👇�]/u);
		assert.ok(
			text.startsWith(
				closed
					? "Tengok keputusan"
					: (voted ? "Saya dah undi " : "Jom undi ") + name,
			),
		);
		assert.equal(
			votingShareText(name, "x", voted, closed),
			"🕌 " + text + " 👇",
		);
		assert.equal(
			votingShareText(name, "native", voted, closed),
			"🕌 " + text + " 👇",
		);
	}
});
