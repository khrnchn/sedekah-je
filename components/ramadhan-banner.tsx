import { ChevronRight } from "lucide-react";
import moment from "moment-hijri";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import {
	type FridayCampaignFeature,
	getCurrentFridayCampaign,
} from "@/app/friday/_lib/queries";
import { getQuestDistrictStats } from "@/app/quest/_lib/queries";
import { Reveal } from "@/app/ramadhan/_components/reveal";
import { clock } from "@/app/ramadhan/_lib/clock";
import { getTodaysFeatured } from "@/app/ramadhan/_lib/queries";
import type { PaymentOption } from "@/app/types/institutions";
import QrCodeDisplay from "@/components/institution/qr-code-display";
import { normalizeInstitutionCategory } from "@/lib/institution-categories";
import { closes, opens, ramadan } from "@/lib/ramadan-voting";
import { getIslamicDateMYT } from "@/lib/ramadhan";
import { capitalizeWords } from "@/lib/utils";
import RamadhanCountdown from "./ramadhan-countdown";

export async function RamadhanBanner() {
	const timing = await clock().catch(() => null);
	if (!timing) return null;
	const { now, next, paused } = timing;
	const votingOpen = now >= opens && !paused;
	if (now < closes) {
		const daysLeft = Math.ceil((ramadan - now) / 86400000);
		const friday = await getCurrentFridayCampaign().catch(() => null);
		if (friday)
			return (
				<div className="grid gap-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-3">
					<FridayBanner feature={friday} />
					<Link
						href="/ramadhan/undi"
						className="group flex min-w-0 items-stretch overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-foreground/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
					>
						<span className="hidden w-28 shrink-0 flex-col items-center justify-center bg-[oklch(0.29_0.045_195)] px-2 text-center text-white dark:bg-primary lg:flex">
							<span className="text-4xl font-extrabold tabular-nums leading-none tracking-[-0.03em]">
								{daysLeft}
							</span>
							<span className="mt-1 text-[11px] font-medium leading-tight text-white/85">
								hari lagi
								<br />
								ke Ramadan
							</span>
						</span>
						<span className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5 lg:flex-col lg:items-start lg:justify-center lg:gap-2 lg:p-4">
							<span className="min-w-0 flex-1 lg:flex-none">
								<span className="block text-xs tabular-nums text-muted-foreground lg:hidden">
									{daysLeft} hari lagi ke Ramadan
								</span>
								<span className="block text-balance text-sm font-semibold leading-snug text-foreground lg:text-base lg:font-bold">
									Undi masjid untuk 30 Hari 30 QR
								</span>
							</span>
							<span className="flex shrink-0 items-center gap-0.5 text-xs font-semibold text-primary">
								{votingOpen ? "Undi sekarang" : "Lihat masjid"}
								<ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" />
							</span>
						</span>
					</Link>
				</div>
			);
		return (
			<Link
				href="/ramadhan/undi"
				className="group flex items-stretch overflow-hidden rounded-xl border border-primary/40 bg-card transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:max-w-2xl"
			>
				<span className="flex w-24 shrink-0 flex-col items-center justify-center bg-[oklch(0.29_0.045_195)] px-2 py-3 text-center text-white dark:bg-primary sm:w-28">
					<span className="text-3xl font-extrabold tabular-nums leading-none tracking-[-0.03em]">
						{daysLeft}
					</span>
					<span className="mt-1 text-[11px] font-medium leading-tight text-white/85">
						hari lagi
						<br />
						ke Ramadan
					</span>
				</span>
				<span className="flex min-w-0 flex-1 flex-col gap-2 p-3 sm:flex-row sm:items-center sm:gap-4 sm:px-4">
					<span className="min-w-0 flex-1">
						<span className="block text-balance text-sm font-bold leading-snug text-foreground sm:text-base">
							Undi masjid untuk 30 Hari 30 QR
						</span>
						<span className="mt-0.5 block text-xs text-muted-foreground">
							Setiap hari Ramadan, satu QR masjid pilihan ramai.{" "}
							{paused && now >= opens
								? "Undian ditutup sementara."
								: "Undi hingga 7 Februari."}
						</span>
					</span>
					<span className="flex shrink-0 items-center gap-0.5 text-xs font-semibold text-primary sm:rounded-md sm:bg-primary sm:py-2 sm:pl-3 sm:pr-2 sm:text-sm sm:text-primary-foreground">
						{votingOpen ? "Undi sekarang" : "Lihat masjid"}
						<ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" />
					</span>
				</span>
			</Link>
		);
	}
	const banner = await campaignBanner().catch(() => null);
	if (next)
		return (
			<>
				{banner}
				<Reveal now={now} next={next} />
			</>
		);
	return banner;
}
async function campaignBanner() {
	const featured = await getTodaysFeatured();
	const { duration, next } = await clock();
	if (featured) {
		return (
			<BannerRow
				href={`/${featured.institutionCategory}/${featured.institutionSlug}`}
				label={
					featured.year === 2027 && duration === 29 && featured.dayNumber === 30
						? "QR Hari Ini · 1 Syawal"
						: `QR Hari Ini, hari ke-${featured.dayNumber}/${featured.year === 2027 ? duration : 30}`
				}
				title={featured.institutionName}
				action="Lihat QR"
			/>
		);
	}

	if (next)
		return (
			<BannerRow
				href="/ramadhan"
				title="30 Hari 30 QR"
				label="Ramadan 2027"
				action="Kalendar"
				leading={null}
			/>
		);
	const fridayFeatured = await getCurrentFridayCampaign();
	if (fridayFeatured) {
		return <FridayBanner feature={fridayFeatured} />;
	}

	// Sya'ban (Hijri month index 7) is the run-up month, so the countdown takes
	// the slot back. Use the MYT Islamic date so the server timezone cannot
	// shift the month at midnight.
	if (moment(getIslamicDateMYT()).iMonth() === 7) {
		return <RamadhanCountdown />;
	}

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
						className="h-1.5 w-16 min-w-6 overflow-hidden rounded-full bg-foreground/10"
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
					<span className="shrink-0 tabular-nums">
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
}

export function FridayBanner({ feature }: { feature: FridayCampaignFeature }) {
	const name = capitalizeWords(feature.institutionName);
	const date = new Intl.DateTimeFormat("ms-MY", {
		weekday: "long",
		day: "numeric",
		month: "short",
		timeZone: "Asia/Kuala_Lumpur",
	}).format(new Date(`${feature.featuredDate}T12:00:00+08:00`));
	const supportedPayment = (feature.supportedPayment ?? []) as PaymentOption[];

	return (
		<Link
			href={`/${normalizeInstitutionCategory(feature.institutionCategory)}/${feature.institutionSlug}`}
			className="group relative grid grid-cols-[88px_minmax(0,1fr)] items-center gap-4 overflow-hidden rounded-xl border border-primary/40 bg-card p-3 transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:grid-cols-[104px_minmax(0,1fr)] sm:p-4 lg:max-w-4xl"
		>
			<GirihPattern />
			<span className="relative">
				{feature.qrContent ? (
					<QrCodeDisplay
						decorative
						fluid
						qrContent={feature.qrContent}
						supportedPayment={supportedPayment}
						// The payment strip wraps to two lines at the mobile size.
						className="rounded-sm max-sm:!pb-[4.5%] max-sm:[&>:last-child]:hidden"
					/>
				) : feature.qrImage ? (
					<Image
						src={feature.qrImage}
						alt=""
						width={104}
						height={104}
						className="aspect-square w-full rounded-sm bg-white object-cover object-top"
					/>
				) : null}
			</span>
			<span className="relative flex min-w-0 flex-col gap-1">
				<span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
					<span className="rounded-full bg-primary px-2 py-0.5 font-bold text-primary-foreground">
						QR Jumaat Pilihan
					</span>
					<span className="text-muted-foreground">{date}</span>
				</span>
				<span className="line-clamp-2 text-balance text-base font-extrabold leading-tight tracking-[-0.02em] text-foreground sm:text-lg">
					{name}
				</span>
				<span className="truncate text-sm text-muted-foreground">
					{capitalizeWords(feature.institutionCity)},{" "}
					{capitalizeWords(feature.institutionState)}
				</span>
				<span className="mt-0.5 flex items-center gap-0.5 text-xs font-semibold text-primary">
					Buka QR
					<ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" />
				</span>
			</span>
		</Link>
	);
}

// Khatam (8-point star) lattice: one star outline per cell, its tips joined to the
// cell edges so neighbouring cells interlock into one continuous line pattern.
function GirihPattern() {
	return (
		<svg
			aria-hidden
			className="pointer-events-none absolute inset-y-0 right-0 h-full w-3/4 text-primary opacity-25 [mask-image:linear-gradient(to_left,black_35%,transparent)] sm:w-1/2 sm:opacity-40"
		>
			<defs>
				<pattern
					id="friday-khatam"
					width="64"
					height="64"
					patternUnits="userSpaceOnUse"
				>
					<g fill="none" stroke="currentColor" strokeWidth="1">
						<polygon points="32.00,10.00 38.44,16.44 47.56,16.44 47.56,25.56 54.00,32.00 47.56,38.44 47.56,47.56 38.44,47.56 32.00,54.00 25.56,47.56 16.44,47.56 16.44,38.44 10.00,32.00 16.44,25.56 16.44,16.44 25.56,16.44" />
						<path d="M32 0v10M32 54V64M0 32h10M54 32H64M0 0L16.44 16.44M64 0L47.56 16.44M0 64L16.44 47.56M64 64L47.56 47.56" />
					</g>
				</pattern>
			</defs>
			<rect width="100%" height="100%" fill="url(#friday-khatam)" />
		</svg>
	);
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
