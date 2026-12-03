import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";

const origin = new URL(
	process.env.BROWSER_TEST_ORIGIN ?? "http://127.0.0.1:3000",
).origin;

async function waitForHomepage() {
	const deadline = Date.now() + 120_000;
	while (Date.now() < deadline) {
		const response = await fetch(origin, {
			signal: AbortSignal.timeout(5_000),
		}).catch(() => null);
		if (response?.ok) return;
		await delay(500);
	}
	throw new Error(`The homepage did not respond at ${origin}`);
}

async function checkSearchHistory(browser, viewport) {
	const context = await browser.newContext({
		viewport,
		colorScheme: viewport.width < 600 ? "dark" : "light",
		serviceWorkers: "block",
	});
	try {
		await context.route("**/*", (route) =>
			new URL(route.request().url()).origin === origin
				? route.continue()
				: route.abort(),
		);
		await context.addInitScript(() => {
			localStorage.setItem("hasSeenSignInAnnouncement", "true");
			sessionStorage.setItem("sedekah-je-geo-skip-auto", "1");
		});

		const page = await context.newPage();
		const input = page.locator('input[type="search"]');
		const masjid = page.locator('fieldset button[data-cat="masjid"]');
		const stateFilter = page.getByRole("combobox");
		const deepLink = `${origin}/?search=Fixture`;
		const categoryLink = `${origin}/?search=Alfa&category=masjid`;
		const stateLink = `${categoryLink}&state=Selangor`;

		// The first client-side directory response tells us the homepage has hydrated.
		await Promise.all([
			page.waitForResponse(
				(response) => {
					const url = new URL(response.url());
					return (
						url.pathname === "/api/institutions" &&
						response.ok() &&
						url.searchParams.get("search") === "Fixture"
					);
				},
				{ timeout: 60_000 },
			),
			page.goto(deepLink, { timeout: 60_000 }),
		]);
		assert.equal(await input.inputValue(), "Fixture");

		await Promise.all([
			page.waitForResponse((response) => {
				const url = new URL(response.url());
				return (
					url.pathname === "/api/institutions" &&
					response.ok() &&
					url.searchParams.get("search") === "Alfa" &&
					url.searchParams.get("category") === "masjid"
				);
			}),
			(async () => {
				await input.fill("Alfa");
				await masjid.click();
			})(),
		]);
		await page.waitForURL(categoryLink);

		await stateFilter.click();
		await page.getByRole("option", { name: /Selangor/ }).click();
		await page.waitForURL(stateLink);

		// Queue a real input event and navigate back in the same browser task.
		await input.evaluate((element) => {
			const setValue = Object.getOwnPropertyDescriptor(
				HTMLInputElement.prototype,
				"value",
			).set;
			setValue.call(element, "stale draft");
			element.dispatchEvent(new Event("input", { bubbles: true }));
			history.back();
		});
		await page.waitForURL(categoryLink);
		await page.getByText("Semua Negeri", { exact: true }).waitFor();
		// Observe past the search debounce window to catch a stale history entry.
		await delay(750);
		assert.equal(page.url(), categoryLink);
		assert.equal(await input.inputValue(), "Alfa");

		await page.goBack();
		await page.waitForURL(deepLink);
		await page.waitForFunction(
			() => document.querySelector('input[type="search"]')?.value === "Fixture",
		);
		assert.equal(await masjid.getAttribute("aria-pressed"), "false");

		await page.goForward();
		await page.waitForURL(categoryLink);
		await page.waitForFunction(
			() => document.querySelector('input[type="search"]')?.value === "Alfa",
		);
		assert.equal(await masjid.getAttribute("aria-pressed"), "true");

		await page.goForward();
		await page.waitForURL(stateLink);
		await stateFilter.getByText("Selangor", { exact: true }).waitFor();
		await input.fill("Alfa Beta");
		await page.waitForURL(
			`${origin}/?search=Alfa+Beta&category=masjid&state=Selangor`,
		);

		await page.getByRole("button", { name: "Set semula", exact: true }).click();
		await page.waitForURL(`${origin}/`);
		await stateFilter.getByText("Semua Negeri", { exact: true }).waitFor();
		assert.equal(await input.inputValue(), "");
		assert.equal(await masjid.getAttribute("aria-pressed"), "false");
		console.log(`Homepage search history passed at ${viewport.width}px.`);
	} finally {
		await context.close();
	}
}

await waitForHomepage();
const browser = await chromium.launch();
try {
	await checkSearchHistory(browser, { width: 1440, height: 900 });
	await checkSearchHistory(browser, { width: 390, height: 844 });
} finally {
	await browser.close();
}
