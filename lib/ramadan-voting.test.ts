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
		const nights = [21, 23, 25, 29, 22, 24, 26, 28, duration === 29 ? 20 : 30];
		assert.deepEqual(
			nights.map((night) => slots.get(night)),
			[1, 2, 3, 4, 5, 6, 7, 8, 9],
		);
		if (duration === 29) assert.deepEqual(slots.get(30), 29);
	});
}
test("changing ranks within the top four preserves each mosque's odd night", () => {
	const reordered = [
		ranked[3],
		ranked[1],
		ranked[0],
		ranked[2],
		...ranked.slice(4),
	].map((m, index) => ({ ...m, votes: ranked[index].votes }));
	for (const duration of [29, 30]) {
		assert.deepEqual(
			placements(reordered, [], duration),
			placements(ranked, [], duration),
		);
	}
});
test("zero votes never fill a vacancy", () => {
	const slots = placements([{ ...ranked[0], votes: 0 }, ranked[1]], [], 30);
	assert.deepEqual([...slots], [[21, 2]]);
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
