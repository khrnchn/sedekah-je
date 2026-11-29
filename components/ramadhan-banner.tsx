import { ChevronRight } from "lucide-react";
import moment from "moment-hijri";
import Link from "next/link";
import type { ReactNode } from "react";
import { getCurrentFridayCampaign } from "@/app/friday/_lib/queries";
import { getQuestDistrictStats } from "@/app/quest/_lib/queries";
import { getTodaysFeatured } from "@/app/ramadhan/_lib/queries";
import RamadhanCountdown from "./ramadhan-countdown";

export async function RamadhanBanner() {
	try {
		const featured = await getTodaysFeatured();
		if (featured) {
			return (
				<BannerRow
					href={`/${featured.institutionCategory}/${featured.institutionSlug}`}
					label={`QR Hari Ini, hari ke-${featured.dayNumber}/30`}
					title={featured.institutionName}
					action="Lihat QR"
					leading={<span className="absolute inset-0 opacity-20 ramadhan-bg" />}
				/>
			);
		}

		const fridayFeatured = await getCurrentFridayCampaign();
		if (fridayFeatured) {
			return (
				<BannerRow
					href={`/${fridayFeatured.institutionCategory}/${fridayFeatured.institutionSlug}`}
					label="QR Jumaat Pilihan"
					title={`${fridayFeatured.institutionName}, ${fridayFeatured.institutionCity}`}
					action="Lihat QR"
				/>
			);
		}

		// Sya'ban (Hijri month index 7) is the run-up month, so the countdown takes the slot back.
		if (moment().iMonth() === 7) return <RamadhanCountdown />;

		const stats = await getQuestDistrictStats();
		const total = stats.reduce((sum, d) => sum + d.total, 0);
		const hasQr = stats.reduce((sum, d) => sum + d.hasQr, 0);
		if (total === 0 || hasQr >= total) return <RamadhanCountdown />;
		const percent = Math.round((hasQr / total) * 100);

		return (
			<BannerRow
				href="/quest"
				label="Misi Masjid Selangor"
				title={
					<span className="flex items-center gap-2.5">
						<span
							className="h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-foreground/10"
							role="progressbar"
							aria-label="Kemajuan Misi Masjid Selangor"
							aria-valuenow={percent}
							aria-valuemin={0}
							aria-valuemax={100}
						>
							<span
								className="block h-full rounded-full bg-primary"
								style={{ width: `${Math.max(percent, 2)}%` }}
							/>
						</span>
						<span className="tabular-nums">
							{hasQr} / {total}
						</span>
						<span className="hidden font-normal text-muted-foreground sm:inline">
							masjid sudah ada QR
						</span>
					</span>
				}
				action="Sertai Quest"
				leading={<QuestStamp />}
			/>
		);
	} catch {
		return null;
	}
}

function BannerRow({
	href,
	label,
	title,
	action,
	leading,
}: {
	href: string;
	label: string;
	title: ReactNode;
	action: string;
	leading?: ReactNode;
}) {
	return (
		<Link
			href={href}
			className="group relative flex items-center gap-3 overflow-hidden rounded-xl border border-border bg-card px-3 py-2.5 transition-colors hover:border-foreground/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:max-w-2xl"
		>
			{leading}
			<span className="relative min-w-0 flex-1">
				<span className="block text-xs text-muted-foreground">{label}</span>
				<span className="block truncate text-sm font-semibold text-foreground">
					{title}
				</span>
			</span>
			<span className="relative flex shrink-0 items-center gap-0.5 text-xs font-semibold text-primary">
				{action}
				<ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" />
			</span>
		</Link>
	);
}

function QuestStamp() {
	return (
		<span
			aria-hidden
			className="relative grid size-9 shrink-0 -rotate-6 place-items-center text-primary"
		>
			<svg viewBox="0 0 100 100" className="absolute inset-0 size-full">
				<defs>
					<path id="home-quest-stamp-top" d="M12,50 a38,38 0 0,1 76,0" />
					<path id="home-quest-stamp-bottom" d="M12,50 a38,38 0 0,0 76,0" />
				</defs>
				<circle
					cx="50"
					cy="50"
					r="46"
					fill="none"
					stroke="currentColor"
					strokeWidth="3.5"
				/>
				<circle
					cx="50"
					cy="50"
					r="30"
					fill="none"
					stroke="currentColor"
					strokeWidth="1.4"
				/>
				<circle cx="12" cy="50" r="2.2" fill="currentColor" />
				<circle cx="88" cy="50" r="2.2" fill="currentColor" />
				<text
					fill="currentColor"
					fontSize="9.5"
					fontWeight="700"
					letterSpacing="1.3"
					textAnchor="middle"
					dominantBaseline="central"
				>
					<textPath href="#home-quest-stamp-top" startOffset="50%">
						SEDEKAH.JE
					</textPath>
				</text>
				<text
					fill="currentColor"
					fontSize="9.5"
					fontWeight="700"
					letterSpacing="1.3"
					textAnchor="middle"
					dominantBaseline="central"
				>
					<textPath href="#home-quest-stamp-bottom" startOffset="50%">
						SELANGOR
					</textPath>
				</text>
			</svg>
			<span
				className="size-4 bg-current"
				style={{ mask: 'url("/masjid.svg") center / contain no-repeat' }}
			/>
		</span>
	);
}
