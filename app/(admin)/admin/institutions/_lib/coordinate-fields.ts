import { z } from "zod";

// Coordinate validation (lat -90 to 90, lon -180 to 180, both optional)
const coordString = z.string().optional().or(z.literal(""));
export const latString = coordString.refine(
	(val) => {
		if (!val || val === "") return true;
		const num = Number.parseFloat(val);
		return !Number.isNaN(num) && num >= -90 && num <= 90;
	},
	{ message: "Latitude must be between -90 and 90" },
);
export const lonString = coordString.refine(
	(val) => {
		if (!val || val === "") return true;
		const num = Number.parseFloat(val);
		return !Number.isNaN(num) && num >= -180 && num <= 180;
	},
	{ message: "Longitude must be between -180 and 180" },
);

/** Parse "lat, lon" paste from Google Maps etc. Returns null if not two valid coords. */
export function parseCoordPaste(
	text: string,
): { lat: number; lon: number } | null {
	const numbers = text.match(/-?\d+\.?\d*/g);
	if (!numbers || numbers.length < 2) return null;

	const a = Number.parseFloat(numbers[0]);
	const b = Number.parseFloat(numbers[1]);
	if (Number.isNaN(a) || Number.isNaN(b)) return null;

	// Malaysia: lat 1–7, lon 99–120. Google Maps format is "lat, lon".
	let lat: number;
	let lon: number;
	if (a >= 1 && a <= 7 && b >= 99 && b <= 120) {
		lat = a;
		lon = b;
	} else if (b >= 1 && b <= 7 && a >= 99 && a <= 120) {
		lat = b;
		lon = a;
	} else {
		// Assume first is lat, second is lon (Google Maps default)
		lat = Math.abs(a) <= 90 ? a : b;
		lon = Math.abs(a) <= 90 ? b : a;
	}

	if (lat < -90 || lat > 90 || lon < -180 || lon > 180) {
		return null;
	}
	return { lat, lon };
}
