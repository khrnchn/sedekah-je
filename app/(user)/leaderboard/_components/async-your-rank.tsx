import { Trophy } from "lucide-react";
import { headers } from "next/headers";
import { auth } from "@/auth";
import { getCurrentUserLeaderboardRank } from "../_lib/queries";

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
		<div className="flex items-center gap-3 rounded-xl border border-primary/30 bg-primary/10 px-4 py-3">
			<Trophy className="size-5 shrink-0 text-primary" aria-hidden />
			<p className="text-sm text-foreground">
				Kedudukan anda{" "}
				<span className="font-extrabold tabular-nums">#{rank.rank}</span>
				<span className="text-muted-foreground">
					{" "}
					· {rank.contributions} QR diluluskan
				</span>
			</p>
		</div>
	);
}
