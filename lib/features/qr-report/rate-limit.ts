/**
 * Best-effort per-IP throttle for anonymous reports, applied before any
 * database work. It lives in process memory: it bounds a single instance,
 * which is how the app is deployed today, but a multi-instance deployment
 * would need a shared counter.
 */
export const REPORT_REQUESTS_PER_HOUR = 10;
const WINDOW_MS = 60 * 60 * 1000;
const MAX_TRACKED_KEYS = 10_000;

const requestsByKey = new Map<string, number[]>();

export function checkReportRequestLimit(
	key: string,
	now = Date.now(),
): boolean {
	const cutoff = now - WINDOW_MS;
	const recent = (requestsByKey.get(key) ?? []).filter((at) => at > cutoff);

	if (recent.length >= REPORT_REQUESTS_PER_HOUR) {
		requestsByKey.set(key, recent);
		return false;
	}

	recent.push(now);
	requestsByKey.set(key, recent);

	if (requestsByKey.size > MAX_TRACKED_KEYS) {
		for (const [existingKey, timestamps] of requestsByKey) {
			if (timestamps.every((at) => at <= cutoff)) {
				requestsByKey.delete(existingKey);
			}
		}
	}

	return true;
}
