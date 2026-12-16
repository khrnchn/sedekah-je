import { useState } from "react";
import { days } from "@/lib/ramadan-voting";
import { capitalizeWords, cn } from "@/lib/utils";

// Mirrors placements() for a 30-night calendar: rank 1 takes the last night.
const topNights = [30, 29, 28, 26, 25, 24, 23, 22, 21];

type Leader = { name: string; state: string; votes: number };

// Night 1 starts as a thin crescent, night 15 is full, night 30 is thin again.
function moonPath(night: number) {
	const phase = 0.1 + ((night - 1) * 0.8) / 29;
	const waxing = phase <= 0.5 ? phase : 1 - phase;
	const width = Math.abs(Math.cos(2 * Math.PI * waxing) * 10).toFixed(2);
	return `M0-10A10 10 0 0 1 0 10A${width} 10 0 0 ${waxing < 0.25 ? 0 : 1} 0-10`;
}

export default function Moons({
	leaders,
	initialNight = 30,
}: {
	leaders: Leader[];
	initialNight?: number;
}) {
	const [night, select] = useState(initialNight);
	const rank = topNights.indexOf(night);
	const leader = leaders[rank];

	return (
		<div className="min-w-0">
			<fieldset
				aria-label="30 malam Ramadan"
				className="grid grid-cols-10 gap-y-1"
			>
				{days.map((n) => {
					const taken = !!leaders[topNights.indexOf(n)];
					return (
						<button
							key={n}
							type="button"
							aria-label={`Malam ${n}`}
							aria-pressed={n === night}
							onClick={() => select(n)}
							className="group flex min-h-12 flex-col items-center justify-center gap-1 rounded-lg transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white aria-pressed:bg-white/15"
						>
							<svg
								viewBox="-11 -11 22 22"
								aria-hidden
								className={cn(
									"size-5 animate-in fade-in zoom-in-50 fill-mode-both motion-reduce:animate-none sm:size-7",
									taken
										? "text-[oklch(0.86_0.13_85)] drop-shadow-[0_0_6px_oklch(0.86_0.13_85/0.6)]"
										: n === 27
											? "text-[oklch(0.82_0.1_183)]"
											: "text-white/45",
								)}
								style={{ animationDelay: `${n * 20}ms` }}
							>
								<circle
									r="10"
									fill={taken ? "currentColor" : "white"}
									fillOpacity={taken ? 0.3 : 0.09}
								/>
								<path
									d={moonPath(n)}
									fill="currentColor"
									transform={n > 15 ? "scale(-1 1)" : undefined}
								/>
							</svg>
							<span className="text-[11px] tabular-nums leading-none text-white/70 group-aria-pressed:font-bold group-aria-pressed:text-white">
								{n}
							</span>
						</button>
					);
				})}
			</fieldset>
			<div
				aria-live="polite"
				className="mt-3 flex min-h-16 items-center gap-3 rounded-lg bg-white/10 px-3.5 py-2.5"
			>
				<span className="shrink-0 text-center text-[11px] leading-tight text-white/75">
					Malam
					<strong className="block text-xl font-extrabold tabular-nums leading-none text-white">
						{night}
					</strong>
				</span>
				<span className="min-w-0 border-l border-white/20 pl-3 text-sm">
					<strong className="line-clamp-2 [overflow-wrap:anywhere]">
						{night === 27
							? "Pilihan Admin"
							: rank < 0
								? "Giliran negeri"
								: leader
									? capitalizeWords(leader.name)
									: "Masih kosong"}
					</strong>
					<span className="block text-xs text-white/75">
						{night === 27
							? "Masjid akan didedahkan pada malam itu."
							: rank < 0
								? "Dipilih supaya setiap negeri ada peluang."
								: leader
									? `#${rank + 1} setakat ini · ${leader.votes} undian · ${leader.state}`
									: `Untuk masjid di kedudukan #${rank + 1}.`}
					</span>
				</span>
			</div>
		</div>
	);
}
export { topNights };
