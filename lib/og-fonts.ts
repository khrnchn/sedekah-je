import { readFile } from "node:fs/promises";
import { join } from "node:path";

let fontsPromise:
	| Promise<
			{ name: string; data: ArrayBuffer; weight: 500 | 700; style: "normal" }[]
	  >
	| undefined;

/** Bundle fonts locally so image generation doesn't depend on a font service. */
export function getOgFonts() {
	fontsPromise ??= Promise.all(
		(
			[
				["Geist-Medium.ttf", 500],
				["Geist-Bold.ttf", 700],
			] as const
		).map(async ([file, weight]) => {
			const buffer = await readFile(
				join(process.cwd(), "public/fonts/geist", file),
			);
			return {
				name: "Geist",
				data: buffer.buffer.slice(
					buffer.byteOffset,
					buffer.byteOffset + buffer.byteLength,
				) as ArrayBuffer,
				weight,
				style: "normal" as const,
			};
		}),
	);
	return fontsPromise;
}
