import { ChevronDown } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { getTodayMYT, toDateString } from "@/lib/ramadhan";
import { cn } from "@/lib/utils";
import { getTopContributors } from "../_lib/queries";
import { ContributionHeatmap } from "./contribution-heatmap";

const summaryClass =
	"flex cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden";
const chevron = (
	<ChevronDown
		aria-hidden
		className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
	/>
);

export async function AsyncTopContributors() {
	const topContributors = await getTopContributors();

	if (topContributors.length === 0) {
		return (
			<div className="rounded-xl border border-dashed border-border px-5 py-12 text-center">
				<p className="font-semibold text-foreground">Belum ada QR diluluskan</p>
				<p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
					Hantar QR institusi untuk membantu komuniti dan mula membina carta
					penghantar QR.
				</p>
			</div>
		);
	}

	const today = toDateString(getTodayMYT());
	const podium = topContributors.slice(0, 3);
	const rest = topContributors.slice(3);

	return (
		<section
			aria-labelledby="leaderboard-top"
			className="flex flex-col gap-4"
			data-tour="leaderboard-top20"
		>
			<div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
				<h2
					id="leaderboard-top"
					className="text-lg font-bold tracking-[-0.015em] text-foreground"
				>
					{topContributors.length} penghantar teratas
				</h2>
				<p className="text-xs text-muted-foreground">
					Dikira daripada QR yang sudah diluluskan penyemak. Tekan nama untuk
					lihat aktiviti setahun.
				</p>
			</div>

			<ol className="grid items-start gap-3 sm:grid-cols-3">
				{podium.map((contributor) => (
					<li
						key={contributor.rank}
						className={cn(
							"rounded-xl border bg-card",
							contributor.rank === 1
								? "border-primary ring-1 ring-primary"
								: "border-border",
						)}
					>
						<details className="group">
							<summary className={cn(summaryClass, "p-4")}>
								<span
									className={cn(
										"grid size-8 shrink-0 place-items-center rounded-full text-sm font-extrabold tabular-nums",
										contributor.rank === 1
											? "bg-primary text-primary-foreground"
											: "bg-muted text-foreground",
									)}
								>
									{contributor.rank}
								</span>
								<Avatar className="size-11">
									<AvatarImage src={contributor.avatar ?? undefined} alt="" />
									<AvatarFallback>{contributor.name.charAt(0)}</AvatarFallback>
								</Avatar>
								<div className="min-w-0">
									<p className="truncate font-bold text-foreground">
										{contributor.name}
									</p>
									<p className="text-sm text-muted-foreground">
										<span className="font-semibold tabular-nums text-foreground">
											{contributor.contributions}
										</span>{" "}
										QR diluluskan
									</p>
								</div>
								<span className="ml-auto">{chevron}</span>
							</summary>
							<div className="px-4 pb-4">
								<ContributionHeatmap days={contributor.days} today={today} />
							</div>
						</details>
					</li>
				))}
			</ol>

			{rest.length > 0 && (
				<ol
					start={4}
					className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card"
				>
					{rest.map((contributor) => (
						<li key={contributor.rank}>
							<details className="group">
								<summary className={cn(summaryClass, "px-4 py-2.5 sm:px-5")}>
									<span className="w-7 shrink-0 text-sm font-semibold tabular-nums text-muted-foreground">
										{contributor.rank}
									</span>
									<Avatar className="size-8">
										<AvatarImage src={contributor.avatar ?? undefined} alt="" />
										<AvatarFallback>
											{contributor.name.charAt(0)}
										</AvatarFallback>
									</Avatar>
									<p className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
										{contributor.name}
									</p>
									<p className="shrink-0 text-sm text-muted-foreground">
										<span className="font-semibold tabular-nums text-foreground">
											{contributor.contributions}
										</span>{" "}
										QR
									</p>
									{chevron}
								</summary>
								<div className="px-4 pb-4 sm:px-5">
									<ContributionHeatmap days={contributor.days} today={today} />
								</div>
							</details>
						</li>
					))}
				</ol>
			)}
		</section>
	);
}
