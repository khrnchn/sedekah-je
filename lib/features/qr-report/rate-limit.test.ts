import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
	checkReportRequestLimit,
	REPORT_REQUESTS_PER_HOUR,
} from "./rate-limit";

describe("checkReportRequestLimit", () => {
	test("allows the hourly budget and rejects the next request", () => {
		const key = "ip-a";
		const now = 1_000_000;

		for (let index = 0; index < REPORT_REQUESTS_PER_HOUR; index += 1) {
			assert.equal(checkReportRequestLimit(key, now + index), true);
		}

		assert.equal(
			checkReportRequestLimit(key, now + REPORT_REQUESTS_PER_HOUR),
			false,
		);
	});

	test("frees the budget once the window passes", () => {
		const key = "ip-b";
		const now = 2_000_000;

		for (let index = 0; index < REPORT_REQUESTS_PER_HOUR; index += 1) {
			checkReportRequestLimit(key, now);
		}
		assert.equal(checkReportRequestLimit(key, now), false);

		assert.equal(checkReportRequestLimit(key, now + 60 * 60 * 1000 + 1), true);
	});

	test("tracks keys independently", () => {
		const now = 3_000_000;

		for (let index = 0; index < REPORT_REQUESTS_PER_HOUR; index += 1) {
			checkReportRequestLimit("ip-c", now);
		}

		assert.equal(checkReportRequestLimit("ip-c", now), false);
		assert.equal(checkReportRequestLimit("ip-d", now), true);
	});
});
