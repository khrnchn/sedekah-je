import posthog from "posthog-js";

const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();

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
	});
}
