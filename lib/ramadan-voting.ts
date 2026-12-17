import { states } from "./institution-constants";

export const opens = Date.parse("2026-12-17T00:00:00+08:00");
// Voting ends and winners go live just before the first Maghrib of Ramadan.
export const closes = Date.parse("2027-02-07T18:00:00+08:00");
// Expected first day. Confirm against the official calendar.
export const ramadan = Date.parse("2027-02-08T00:00:00+08:00");
export const campaignDate = (day: number) =>
	new Date(Date.UTC(2027, 1, 7 + day)).toISOString().slice(0, 10);
export const days = Array.from({ length: 30 }, (_, i) => i + 1);
// Night 1 starts as a thin crescent, night 15 is full, night 30 is thin again.
export function moonPath(night: number) {
	const phase = 0.1 + ((night - 1) * 0.8) / 29;
	const waxing = phase <= 0.5 ? phase : 1 - phase;
	const width = Math.abs(Math.cos(2 * Math.PI * waxing) * 10).toFixed(2);
	return `M0-10A10 10 0 0 1 0 10A${width} 10 0 0 ${waxing < 0.25 ? 0 : 1} 0-10`;
}
export const platforms = ["whatsapp", "x", "copy", "native"];
export type Candidate = {
	id: number;
	name: string;
	slug: string;
	state: string;
	city: string;
	votes: number;
};
export function placements(
	ranked: Candidate[],
	rotation: string[],
	duration: number,
) {
	const voted = ranked.filter((m) => m.votes > 0);
	const national = voted.slice(0, 9);
	const late = days
		.filter((d) => d <= duration && d !== 27)
		.reverse()
		.slice(0, 9);
	const calendar = new Map<number, number>();
	national.forEach((m, i) => calendar.set(late[i], m.id));
	const remaining = voted.slice(9);
	const represented = new Set(national.map((m) => m.state));
	const order = [
		...new Set([...rotation, ...states, ...remaining.map((m) => m.state)]),
	];
	const early = days.filter((d) => !late.includes(d) && d !== 27);
	while (remaining.length && early.length) {
		for (const state of order) {
			if (represented.has(state)) continue;
			const index = remaining.findIndex((m) => m.state === state);
			if (index < 0) continue;
			calendar.set(early.shift()!, remaining.splice(index, 1)[0].id);
			if (!early.length) break;
		}
		represented.clear();
	}
	return calendar;
}
export function validatePrayer(evening: string, at: Date) {
	if (!(
		at.getTime() >= Date.parse(evening + "T18:00:00+08:00") &&
		at.getTime() < Date.parse(evening + "T21:00:00+08:00")
	))
		throw new Error("Waktu Maghrib tidak sah");
	return { evening, maghrib: at };
}
