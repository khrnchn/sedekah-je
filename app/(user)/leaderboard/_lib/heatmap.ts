export type HeatmapDay = { date: string; count: number; level: number };

const dayMs = 86400000;
const WEEKS = 53;

// Columns are Monday-first weeks ending with the week that holds `today`.
// Days after `today` are null so the last column can be partial.
export function buildWeeks(
	today: string,
	days: Record<string, number>,
): (HeatmapDay | null)[][] {
	const end = Date.parse(today + "T00:00:00Z");
	const mondayOffset = (new Date(end).getUTCDay() + 6) % 7;
	const start = end - (mondayOffset + (WEEKS - 1) * 7) * dayMs;
	const max = Math.max(0, ...Object.values(days));

	return Array.from({ length: WEEKS }, (_, week) =>
		Array.from({ length: 7 }, (_, weekday) => {
			const time = start + (week * 7 + weekday) * dayMs;
			if (time > end) return null;
			const date = new Date(time).toISOString().slice(0, 10);
			const count = days[date] ?? 0;
			return {
				date,
				count,
				level: count === 0 ? 0 : Math.ceil((count / max) * 4),
			};
		}),
	);
}
