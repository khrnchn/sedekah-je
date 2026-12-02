import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { getTopContributors } from "../_lib/queries";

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
					Dikira daripada QR yang sudah diluluskan penyemak.
				</p>
			</div>

			<ol className="grid gap-3 sm:grid-cols-3">
				{podium.map((contributor) => (
					<li
						key={contributor.rank}
						className={cn(
							"flex items-center gap-3 rounded-xl border bg-card p-4",
							contributor.rank === 1
								? "border-primary ring-1 ring-primary"
								: "border-border",
						)}
					>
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
					</li>
				))}
			</ol>

			{rest.length > 0 && (
				<ol
					start={4}
					className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card"
				>
					{rest.map((contributor) => (
						<li
							key={contributor.rank}
							className="flex items-center gap-3 px-4 py-2.5 sm:px-5"
						>
							<span className="w-7 shrink-0 text-sm font-semibold tabular-nums text-muted-foreground">
								{contributor.rank}
							</span>
							<Avatar className="size-8">
								<AvatarImage src={contributor.avatar ?? undefined} alt="" />
								<AvatarFallback>{contributor.name.charAt(0)}</AvatarFallback>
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
						</li>
					))}
				</ol>
			)}
		</section>
	);
}
