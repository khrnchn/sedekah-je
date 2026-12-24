import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

test("partner application actions enforce ownership, account quotas, and the shared recipient quota", () => {
	const result = spawnSync(
		process.execPath,
		["run", `${import.meta.dir}/__fixtures__/actions.js`],
		{ cwd: process.cwd(), encoding: "utf8", timeout: 30_000 },
	);
	assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
});
