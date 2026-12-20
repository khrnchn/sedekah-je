import assert from "node:assert/strict";
import { test } from "node:test";
import { buildWeeks } from "./heatmap";

test("weeks start on Monday and end on today's week with future days empty", () => {
	// 2026-12-20 is a Sunday, 2026-12-17 a Thursday.
	const sunday = buildWeeks("2026-12-20", {});
	assert.equal(sunday.length, 53);
	assert.equal(sunday[0][0]?.date, "2025-12-15");
	assert.equal(sunday.at(-1)?.at(-1)?.date, "2026-12-20");

	const thursday = buildWeeks("2026-12-17", {}).at(-1);
	assert.equal(thursday?.[0]?.date, "2026-12-14");
	assert.equal(thursday?.[3]?.date, "2026-12-17");
	assert.deepEqual(thursday?.slice(4), [null, null, null]);
});

test("levels scale against the busiest day", () => {
	const week = buildWeeks("2026-12-20", {
		"2026-12-14": 1,
		"2026-12-15": 4,
		"2026-12-16": 8,
	}).at(-1);
	assert.deepEqual(
		week?.map((day) => day?.level),
		[1, 2, 4, 0, 0, 0, 0],
	);
});
