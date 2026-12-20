import { headers } from "next/headers";
import { ContributionHeatmap } from "@/app/(user)/leaderboard/_components/contribution-heatmap";
import { getContributionDays } from "@/app/(user)/leaderboard/_lib/queries";
import { auth } from "@/auth";
import { getTodayMYT, toDateString } from "@/lib/ramadhan";

export async function AsyncContributionHeatmap() {
	const session = await auth.api.getSession({ headers: await headers() });
	if (!session?.user?.id) return null;

	const days = (await getContributionDays([session.user.id])).get(
		session.user.id,
	);
	if (!days) return null;

	return (
		<section
			aria-labelledby="my-contributions-heatmap"
			className="rounded-xl border border-border bg-card p-4 sm:p-5"
		>
			<h2
				id="my-contributions-heatmap"
				className="mb-3 text-sm font-bold text-foreground"
			>
				Aktiviti setahun
			</h2>
			<ContributionHeatmap days={days} today={toDateString(getTodayMYT())} />
		</section>
	);
}
