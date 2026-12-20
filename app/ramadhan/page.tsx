import type { Metadata } from "next";
import Link from "next/link";
import PageFooter from "@/components/layout/page-footer";
import PageHeader from "@/components/layout/page-header";
import { Header } from "@/components/shared/header";
import PageSection from "@/components/shared/page-section";
import {
	getRamadhanWindowForGregorianYear,
	getTodayMYT,
	isCurrentGregorianYearRamadhanActive,
	toDateString,
} from "@/lib/ramadhan";
import { Tracker } from "../rekod/tracker";
import { RamadhanCalendar } from "./_components/ramadhan-calendar";
import { RamadhanMissingQr } from "./_components/ramadhan-missing-qr";
import { RamadhanTodayCard } from "./_components/ramadhan-today-card";
import { Reveal } from "./_components/reveal";
import { clock } from "./_lib/clock";
import {
	getCampaignByYear,
	getMissingQrMosques,
	getTodaysFeatured,
} from "./_lib/queries";

export const dynamic = "force-dynamic";
const BASE_URL = "https://sedekah.je";

export async function generateMetadata(): Promise<Metadata> {
	const current = await getTodaysFeatured();
	return {
		alternates: { canonical: "/ramadhan" },
		title: "30 Hari 30 QR — Kempen Ramadan",
		description:
			"Ikuti kempen #SedekahJe 30 Hari 30 QR — satu institusi, satu kod QR setiap hari sepanjang Ramadan. Imbas kod QR dan tunaikan sedekah anda dengan mudah.",
		openGraph: {
			title: "30 Hari 30 QR — Kempen Ramadan | Sedekah Je",
			description:
				"Ikuti kempen #SedekahJe 30 Hari 30 QR — satu institusi, satu kod QR setiap hari sepanjang Ramadan. Imbas dan sedekah dengan mudah.",
			images: [
				current
					? `${BASE_URL}/api/og/ramadhan/${current.dayNumber}?year=${current.year}&v=3`
					: `${BASE_URL}/sedekahje-og-ramadhan.png`,
			],
		},
		robots: (
			getTodayMYT().getFullYear() === 2027
				? (await clock()).live
				: isCurrentGregorianYearRamadhanActive()
		)
			? undefined
			: { index: false, follow: true },
	};
}

export default async function RamadhanPage() {
	const year = getTodayMYT().getFullYear();

	const [campaign, todaysFeatured, missingQrMosques] = await Promise.all([
		getCampaignByYear(year),
		getTodaysFeatured(),
		getMissingQrMosques(),
	]);

	const { date: todayDateStr, now, next, duration, live } = await clock();
	const todayDayNumber = todaysFeatured?.dayNumber ?? null;

	const ramadhanWindow = getRamadhanWindowForGregorianYear(year);
	const startDate =
		year === 2027
			? "2027-02-08"
			: (campaign.find((c) => c.dayNumber === 1)?.featuredDate ??
				(ramadhanWindow
					? toDateString(ramadhanWindow.startDate)
					: `${year}-03-01`));

	// Upcoming days must not reach the client payload.
	const campaignByDay = Object.fromEntries(
		campaign
			.filter((c) => c.featuredDate <= todayDateStr)
			.map((c) => [c.dayNumber, c]),
	) as Record<number, (typeof campaign)[number]>;

	return (
		<>
			<Header ramadhanActive={year === 2027 ? live : undefined} />
			<main>
				<PageSection>
					<PageHeader
						title={`30 Hari 30 QR, Kempen Ramadan ${year}`}
						description="Satu institusi, satu kod QR setiap hari sepanjang Ramadan. Jom bersedekah!"
					/>

					<Link
						className="font-semibold text-primary underline"
						href="/ramadhan/undi"
					>
						Ramadan 2027 · 30 Masjid, Pilihan Anda
					</Link>
					{year === 2027 && (
						<>
							<Reveal next={next} now={now} />
							{duration === 29 && (
								<p>Pilihan ke-30 akan dipaparkan pada 1 Syawal.</p>
							)}
						</>
					)}
					{todaysFeatured && (
						<RamadhanTodayCard
							duration={year === 2027 ? duration : 30}
							featured={todaysFeatured}
							baseUrl={BASE_URL}
						/>
					)}

					{year === 2027 && todayDateStr >= startDate && (
						<Tracker
							today={todayDateStr}
							ramadan={{ start: startDate, duration }}
						/>
					)}
					<RamadhanMissingQr mosques={missingQrMosques} />

					<section
						aria-labelledby="ramadhan-calendar"
						className="flex flex-col gap-4"
					>
						<h2
							id="ramadhan-calendar"
							className="text-lg font-bold tracking-[-0.015em] text-foreground"
						>
							Kalendar 30 Hari
						</h2>
						<RamadhanCalendar
							duration={year === 2027 ? duration : 30}
							year={year}
							startDate={startDate}
							campaignByDay={campaignByDay}
							todayDayNumber={todayDayNumber}
							todayDateStr={todayDateStr}
							baseUrl={BASE_URL}
						/>
					</section>
				</PageSection>
			</main>
			<PageFooter />
		</>
	);
}
