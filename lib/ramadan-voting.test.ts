import assert from "node:assert/strict";
import { test } from "node:test";
import {
	campaignDate,
	days,
	placements,
	validatePrayer,
	opens,
	closes,
} from "./ramadan-voting";
const ranked = days.map((id) => ({
	id,
	name: String(id),
	slug: String(id),
	city: "Bandar",
	state:
		id <= 9
			? "Johor"
			: id === 10
				? "W.P. Putrajaya"
				: id === 11
					? "Kedah"
					: "Johor",
	votes: 31 - id,
	shares: id * 100,
}));
for (const duration of [29, 30]) {
	test(`${duration} days reserve night 27 and rotate states after national seats`, () => {
		const slots = placements(ranked, ["Johor", "Kedah"], duration);
		assert.deepEqual(slots.has(27), false);
		assert.deepEqual(new Set(slots.values()).size, 29);
		assert.deepEqual(slots.get(1), 11);
		assert.deepEqual(slots.get(2), 10);
		assert.deepEqual(slots.get(3), 12);
		assert.deepEqual(slots.get(duration), 1);
		assert.deepEqual(slots.get(duration - 9), 9);
		assert.deepEqual(slots.get(26), duration - 26);
		if (duration === 29) assert.deepEqual(slots.get(30), 29);
	});
}
test("zero votes never fill a vacancy", () => {
	const slots = placements([{ ...ranked[0], votes: 0 }, ranked[1]], [], 30);
	assert.deepEqual([...slots], [[30, 2]]);
});
test("MYT boundaries and previous evening", () => {
	assert.deepEqual(new Date(opens).toISOString(), "2026-12-16T16:00:00.000Z");
	// Voting ends on the eve of day 1, before the earliest valid Maghrib.
	assert.equal(closes, Date.parse(campaignDate(0) + "T18:00:00+08:00"));
	assert.deepEqual(campaignDate(27), "2027-03-06");
	const at = new Date("2027-03-05T11:28:00Z");
	assert.deepEqual(validatePrayer(campaignDate(26), at).maghrib, at);
	assert.throws(() => validatePrayer(campaignDate(27), at));
	assert.throws(() => validatePrayer(campaignDate(26), new Date(NaN)));
});
