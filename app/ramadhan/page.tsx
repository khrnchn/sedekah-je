import type { Metadata } from "next";
import PageFooter from "@/components/layout/page-footer";
import PageHeader from "@/components/layout/page-header";
import { Header } from "@/components/shared/header";
import PageSection from "@/components/shared/page-section";
import {
	getIslamicDateMYT,
	getRamadhanWindowForGregorianYear,
	getTodayMYT,
	isCurrentGregorianYearRamadhanActive,
	toDateString,
} from "@/lib/ramadhan";
import { RamadhanCalendar } from "./_components/ramadhan-calendar";
import { RamadhanMissingQr } from "./_components/ramadhan-missing-qr";
import { RamadhanTodayCard } from "./_components/ramadhan-today-card";
import {
	getCampaignByYear,
	getMissingQrMosques,
	getTodaysFeatured,
} from "./_lib/queries";

const BASE_URL = "https://sedekah.je";

export async function generateMetadata(): Promise<Metadata> {
	return {
		alternates: { canonical: "/ramadhan" },
		title: "30 Hari 30 QR — Kempen Ramadan",
		description:
			"Ikuti kempen #SedekahJe 30 Hari 30 QR — satu institusi, satu kod QR setiap hari sepanjang Ramadan. Imbas kod QR dan tunaikan sedekah anda dengan mudah.",
		openGraph: {
			title: "30 Hari 30 QR — Kempen Ramadan | Sedekah Je",
			description:
				"Ikuti kempen #SedekahJe 30 Hari 30 QR — satu institusi, satu kod QR setiap hari sepanjang Ramadan. Imbas dan sedekah dengan mudah.",
			images: [`${BASE_URL}/sedekahje-og-ramadhan.png`],
		},
		robots: isCurrentGregorianYearRamadhanActive()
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

	const todayDateStr = toDateString(getIslamicDateMYT());
	const todayDayNumber = todaysFeatured?.dayNumber ?? null;

	const ramadhanWindow = getRamadhanWindowForGregorianYear(year);
	const startDate =
		campaign.find((c) => c.dayNumber === 1)?.featuredDate ??
		(ramadhanWindow ? toDateString(ramadhanWindow.startDate) : `${year}-03-01`);

	// Upcoming days must not reach the client payload.
	const campaignByDay = Object.fromEntries(
		campaign
			.filter((c) => c.featuredDate <= todayDateStr)
			.map((c) => [c.dayNumber, c]),
	) as Record<number, (typeof campaign)[number]>;

	return (
		<>
			<Header />
			<main>
				<PageSection>
					<PageHeader
						title={`30 Hari 30 QR, Kempen Ramadan ${year}`}
						description="Satu institusi, satu kod QR setiap hari sepanjang Ramadan. Jom bersedekah!"
					/>

					{todaysFeatured && (
						<RamadhanTodayCard featured={todaysFeatured} baseUrl={BASE_URL} />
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
