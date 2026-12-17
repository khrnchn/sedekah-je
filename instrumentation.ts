import type { PostHog } from "posthog-node";

let posthogServer: PostHog | null = null;

async function getPostHogServer(): Promise<PostHog | null> {
	const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
	if (!token) {
		if (process.env.NODE_ENV !== "production") {
			console.warn(
				"NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN is configured",
			);
		}
		return null;
	}
	if (!posthogServer) {
		const { PostHog } = await import("posthog-node");
		posthogServer = new PostHog(token, {
			host: process.env.NEXT_PUBLIC_POSTHOG_HOST,
			flushAt: 1,
			flushInterval: 0,
			requestTimeout: 2000,
			fetchRetryCount: 0,
		});
	}
	return posthogServer;
}

export async function register() {
	if (
		process.env.NEXT_RUNTIME !== "nodejs" ||
		process.env.NODE_ENV !== "production" ||
		process.env.NEXT_PHASE === "phase-production-build"
	)
		return;
	const { autoAssign } =
		await import("@/app/(admin)/admin/ramadhan/_lib/schedule");
	let assigning = false;
	const ramadan = setInterval(async () => {
		if (assigning) return;
		assigning = true;
		try {
			if (await autoAssign()) clearInterval(ramadan);
		} catch (error) {
			console.error("[ramadan] Automatic assignment failed", error);
		} finally {
			assigning = false;
		}
	}, 30_000);
	ramadan.unref();
	if (!process.env.MAILERSEND_API_KEY) return;
	const { drainPendingBankApprovalEmails } =
		await import("@/lib/email/bank-account-approval");
	let running = false;
	const timer = setInterval(async () => {
		if (running) return;
		running = true;
		try {
			await drainPendingBankApprovalEmails();
		} catch {
			console.error("[bank account email] Pending queue scan failed");
		} finally {
			running = false;
		}
	}, 30_000);
	timer.unref();
}

// Next.js calls this when a Server Component, Route Handler, or Server Action throws.
export async function onRequestError(
	err: unknown,
	request: { path: string; method: string },
	context: { routerKind: string; routePath: string; routeType: string },
) {
	if (process.env.NEXT_RUNTIME !== "nodejs") return;
	try {
		const posthog = await getPostHogServer();
		await posthog?.captureExceptionImmediate(err, {
			properties: {
				request_path: request.path,
				request_method: request.method,
				router_kind: context.routerKind,
				route_path: context.routePath,
				route_type: context.routeType,
			},
		});
	} catch {
		// Error reporting must never affect the request.
	}
}
