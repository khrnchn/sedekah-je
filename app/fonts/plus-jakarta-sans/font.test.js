import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

test("the self-hosted Plus Jakarta Sans font is a complete WOFF2 asset", () => {
	const font = readFileSync(
		new URL("./PlusJakartaSans.woff2", import.meta.url),
	);
	expect(font.subarray(0, 4).toString("ascii")).toBe("wOF2");
	expect(font.readUInt32BE(8)).toBe(font.length);
	expect(font.readUInt16BE(12)).toBeGreaterThan(0);
});
