import posthog from "posthog-js";

const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();

const urlPropertyKeys = [
	"$current_url",
	"$pathname",
	"$referrer",
	"$session_entry_url",
	"$session_entry_pathname",
	"$session_entry_referrer",
] as const;

function scrubUrl(value: string): string {
	if (!value || value === "$direct") return value;
	try {
		const absolute = /^https?:\/\//i.test(value);
		const url = new URL(value, "http://localhost");
		url.search = "";
		url.hash = "";
		url.pathname = url.pathname
			.replace(/^\/admin\/users\/[^/]+/, "/admin/users/:id")
			.replace(
				/^\/admin\/institutions\/[^/]+\/[^/]+/,
				"/admin/institutions/:status/:id",
			);
		return absolute ? url.toString() : url.pathname;
	} catch {
		return value;
	}
}

// Keep search terms, account ids, and campaign params out of captured URLs.
// PostHog only records explicit product events and errors. Traffic comes from
// Cloudflare Web Analytics, and memory persistence keeps PostHog cookieless.
if (token) {
	posthog.init(token, {
		api_host: "/ingest",
		ui_host: process.env.NEXT_PUBLIC_POSTHOG_HOST?.includes("eu.")
			? "https://eu.posthog.com"
			: "https://us.posthog.com",
		defaults: "2026-08-30",
		persistence: "memory",
		autocapture: false,
		capture_pageview: false,
		capture_pageleave: false,
		capture_heatmaps: false,
		capture_dead_clicks: false,
		capture_performance: false,
		disable_session_recording: true,
		disable_surveys: true,
		capture_exceptions: true,
		before_send: (event) => {
			for (const key of urlPropertyKeys) {
				const value = event.properties?.[key];
				if (typeof value === "string") {
					event.properties[key] = scrubUrl(value);
				}
			}
			return event;
		},
	});
}
