import { ChevronDown, Trophy } from "lucide-react";
import { headers } from "next/headers";
import { auth } from "@/auth";
import { getTodayMYT, toDateString } from "@/lib/ramadhan";
import { getCurrentUserLeaderboardRank } from "../_lib/queries";
import { ContributionHeatmap } from "./contribution-heatmap";

export async function AsyncYourRank() {
	const hdrs = await headers();
	const session = await auth.api.getSession({ headers: hdrs });

	if (!session?.user?.id) {
		return null;
	}

	const rank = await getCurrentUserLeaderboardRank(session.user.id);

	if (!rank) {
		return null;
	}

	return (
		<details className="group rounded-xl border border-primary/30 bg-primary/10">
			<summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
				<Trophy className="size-5 shrink-0 text-primary" aria-hidden />
				<p className="text-sm text-foreground">
					Kedudukan anda{" "}
					<span className="font-extrabold tabular-nums">#{rank.rank}</span>
					<span className="text-muted-foreground">
						{" "}
						· {rank.contributions} QR diluluskan
					</span>
				</p>
				<ChevronDown
					aria-hidden
					className="ml-auto size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
				/>
			</summary>
			<div className="px-4 pb-4">
				<ContributionHeatmap
					days={rank.days}
					today={toDateString(getTodayMYT())}
				/>
			</div>
		</details>
	);
}
