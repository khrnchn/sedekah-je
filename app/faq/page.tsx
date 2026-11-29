"use client";

import { MessageCircle, Search } from "lucide-react";
import Link from "next/link";
import {
	type ReactNode,
	useCallback,
	useEffect,
	useMemo,
	useState,
} from "react";
import PageFooter from "@/components/layout/page-footer";
import PageHeader from "@/components/layout/page-header";
import { Header } from "@/components/shared/header";
import PageSection from "@/components/shared/page-section";
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type FaqEntry = {
	id: string;
	question: string;
	answer: ReactNode;
	/** Plain text for search when answer is not a string */
	searchText?: string;
};

type FaqCategory = {
	title: string;
	faqs: FaqEntry[];
};

const faqCategories: FaqCategory[] = [
	{
		title: "Sumbangan & Derma",
		faqs: [
			{
				id: "submit-qr-dari-masjid",
				question:
					"Saya ada beberapa gambar kod QR yang diambil dari masjid. Bagaimanakah cara untuk saya menyumbang?",
				searchText:
					"log masuk submit kod QR baru semak masjid tersenarai laman web contribute",
				answer: (
					<>
						Anda boleh klik butang "Log Masuk" untuk submit kod QR baru. Sila
						semak terlebih dahulu jika masjid tersebut telah tersenarai di laman
						web kami. Anda perlu{" "}
						<Link
							href="/contribute"
							className="font-medium text-primary hover:underline"
						>
							log masuk untuk submit
						</Link>
						.
					</>
				),
			},
			{
				id: "derma-terus-sampai",
				question:
					"Bagaimana saya tahu derma saya terus sampai kepada penerima yang dimaksudkan?",
				answer:
					"Bayaran anda pergi terus ke akaun bank atau e-dompet di sebalik kod QR. sedekah.je tidak memegang wang anda. Sebelum membayar, semak nama penerima yang dipaparkan oleh aplikasi bank anda sepadan dengan institusi tersebut.",
			},
			{
				id: "tiada-yuran-komisen",
				question:
					"Adakah platform ini mengambil sebarang yuran atau komisen daripada derma?",
				answer:
					"Tidak, sedekah.je tidak mengambil sebarang yuran atau komisen. Sesetengah kaedah pembayaran seperti ToyyibPay mungkin mengenakan caj transaksi mereka sendiri.",
			},
		],
	},
	{
		title: "Keselamatan & Privasi",
		faqs: [
			{
				id: "keselamatan-derma",
				question: "Selamatkah untuk membuat derma melalui platform ini?",
				answer:
					"Platform ini hanya menyediakan senarai QR yang dihantar oleh komuniti. Setiap kod QR disemak oleh admin sebelum diterbitkan, dan hanya institusi yang mempunyai lencana Disahkan telah disahkan dengan pihak institusi. Sentiasa semak nama penerima dalam aplikasi bank anda sebelum membayar.",
			},
			{
				id: "bebas-dari-pihak-ketiga",
				question:
					"Adakah platform ini mempunyai kaitan dengan mana-mana organisasi atau pihak ketiga?",
				answer:
					"Tidak, platform ini sepenuhnya bebas dan merupakan sebuah projek sumber terbuka. Ia tidak mempunyai kaitan dengan mana-mana organisasi, perniagaan, atau individu.",
			},
		],
	},
	{
		title: "Mengenai Platform",
		faqs: [
			{
				id: "pengurusan-platform",
				question: "Siapakah yang mengurus dan membangunkan platform ini?",
				searchText:
					"komuniti tech X penyelenggara penyumbang kod github contributors sumber terbuka",
				answer: (
					<>
						Platform ini dimulakan oleh{" "}
						<Link
							aria-label="khairin"
							href="https://x.com/khrnchn"
							target="_blank"
							rel="noopener noreferrer"
							className="text-primary hover:underline"
						>
							khairin
						</Link>{" "}
						dan dikendalikan bersama oleh komuniti tech yang kebanyakannya dari
						X. Anda boleh melihat senarai penyelenggara dan penyumbang kod di{" "}
						<Link
							href="https://github.com/khrnchn/sedekah-je/graphs/contributors"
							target="_blank"
							rel="noopener noreferrer"
							className="text-primary hover:underline"
						>
							GitHub
						</Link>
						. Kami juga mempunyai beberapa orang admin (sukarela) yang membantu
						menapis QR-QR yang dihantar oleh pengguna.
					</>
				),
			},
		],
	},
	{
		title: "Bantuan & Sokongan",
		faqs: [
			{
				id: "isu-derma-atau-qr",
				question:
					"Apa yang perlu saya lakukan jika terdapat isu dengan derma atau kod QR?",
				searchText: "hubungi x twitter sedekahje bantuan isu",
				answer: (
					<>
						Anda boleh menghubungi akaun X kami di{" "}
						<Link
							href="https://x.com/sedekahje"
							className="text-primary hover:underline"
							target="_blank"
							rel="noopener noreferrer"
						>
							@sedekahje
						</Link>
						, atau akaun threads khairin di{" "}
						<Link
							href="https://threads.com/@khrnchn"
							className="text-primary hover:underline"
							target="_blank"
							rel="noopener noreferrer"
						>
							@khrnchn
						</Link>
						. Kami akan cuba membantu secepat mungkin.
					</>
				),
			},
		],
	},
];

function collectSearchBlob(faq: FaqEntry): string {
	const answerPart =
		typeof faq.answer === "string" ? faq.answer : (faq.searchText ?? "");
	return `${faq.question} ${answerPart}`.toLowerCase();
}

const allFaqIds = new Set(
	faqCategories.flatMap((category) => category.faqs.map((faq) => faq.id)),
);

type FlatFaqItem = {
	id: string;
	categoryTitle: string;
	question: string;
	answer: ReactNode;
};

const FAQ = () => {
	const [query, setQuery] = useState("");
	const [activeCategory, setActiveCategory] = useState<string | null>(null);
	const [requestedOpenValue, setRequestedOpenValue] = useState<
		string | undefined
	>(undefined);

	// Must run before the replaceState effect below, which would strip the hash.
	useEffect(() => {
		const hash = window.location.hash.slice(1);
		if (hash && allFaqIds.has(hash)) setRequestedOpenValue(hash);
	}, []);

	const filteredItems = useMemo(() => {
		const q = query.trim().toLowerCase();
		const items: FlatFaqItem[] = [];
		faqCategories.forEach((category) => {
			if (activeCategory && category.title !== activeCategory) return;
			category.faqs.forEach((faq) => {
				if (!q || collectSearchBlob(faq).includes(q)) {
					items.push({
						id: faq.id,
						categoryTitle: category.title,
						question: faq.question,
						answer: faq.answer,
					});
				}
			});
		});
		return items;
	}, [query, activeCategory]);

	const openValue =
		requestedOpenValue &&
		filteredItems.some((item) => item.id === requestedOpenValue)
			? requestedOpenValue
			: undefined;

	useEffect(() => {
		const url = `${window.location.pathname}${window.location.search}${openValue ? `#${openValue}` : ""}`;
		window.history.replaceState(null, "", url);
	}, [openValue]);

	const handleOpenChange = useCallback((value: string) => {
		const next = value === "" ? undefined : value;
		setRequestedOpenValue(next);
	}, []);

	const chipClassName =
		"inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-[13.5px] font-medium text-foreground transition-colors duration-150 hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background";

	return (
		<>
			<Header />
			<main>
				<PageSection>
					<PageHeader
						title="Soalan Lazim"
						description="Jawapan ringkas tentang derma, keselamatan QR, dan cara menggunakan sedekah.je."
					/>

					<div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:gap-12">
						<div className="flex min-w-0 max-w-3xl flex-col gap-4">
							<Input
								type="search"
								placeholder="Cari soalan…"
								value={query}
								onChange={(e) => setQuery(e.target.value)}
								startIcon={Search}
								className="h-11"
								aria-label="Cari soalan lazim"
							/>
							<fieldset
								aria-label="Tapis kategori soalan"
								className="-mx-4 flex min-w-0 gap-1.5 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden"
							>
								<button
									type="button"
									aria-pressed={activeCategory === null}
									onClick={() => setActiveCategory(null)}
									className={chipClassName}
								>
									Semua
								</button>
								{faqCategories.map((category) => (
									<button
										key={category.title}
										type="button"
										aria-pressed={activeCategory === category.title}
										onClick={() =>
											setActiveCategory((current) =>
												current === category.title ? null : category.title,
											)
										}
										className={chipClassName}
									>
										{category.title}
									</button>
								))}
							</fieldset>

							{filteredItems.length === 0 ? (
								<p className="rounded-xl border border-dashed border-border px-4 py-10 text-center text-sm leading-relaxed text-muted-foreground">
									Tiada soalan yang sepadan. Cuba perkataan lain atau kosongkan
									carian.
								</p>
							) : (
								<Accordion
									type="single"
									collapsible
									className="rounded-xl border border-border bg-card px-4 sm:px-6"
									value={openValue}
									onValueChange={handleOpenChange}
								>
									{filteredItems.map((item) => (
										<AccordionItem
											id={item.id}
											key={item.id}
											value={item.id}
											className="scroll-mt-24 border-b border-border last:border-b-0"
										>
											<AccordionTrigger className="min-h-11 gap-0 py-4 text-left hover:no-underline">
												<span className="flex flex-col items-start gap-1 pr-4 text-left">
													<span className="text-xs text-muted-foreground">
														{item.categoryTitle}
													</span>
													<span className="text-[15px] font-semibold leading-snug text-foreground sm:text-base">
														{item.question}
													</span>
												</span>
											</AccordionTrigger>
											<AccordionContent className="pb-5 pt-0">
												<div className="max-w-prose text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
													{item.answer}
												</div>
											</AccordionContent>
										</AccordionItem>
									))}
								</Accordion>
							)}
						</div>

						<aside className="rounded-xl border border-border bg-card p-5 sm:p-6 lg:sticky lg:top-6">
							<h2 className="flex items-center gap-2 text-base font-bold tracking-[-0.01em] text-foreground">
								<MessageCircle
									className="size-5 shrink-0 text-primary"
									aria-hidden
								/>
								Masih ada soalan?
							</h2>
							<p className="mt-2 text-pretty text-sm leading-relaxed text-muted-foreground">
								Hantar mesej di X atau buka isu di GitHub jika anda perlukan
								bantuan atau ingin melaporkan masalah kod QR.
							</p>
							<div className="mt-4 flex flex-col gap-2">
								<Button asChild>
									<Link
										href="https://x.com/sedekahje"
										target="_blank"
										rel="noopener noreferrer"
									>
										Hubungi kami
									</Link>
								</Button>
								<Button asChild variant="outline">
									<Link
										href="https://github.com/khrnchn/sedekah-je/issues"
										target="_blank"
										rel="noopener noreferrer"
									>
										Laporkan isu
									</Link>
								</Button>
							</div>
						</aside>
					</div>
				</PageSection>
			</main>
			<PageFooter />
		</>
	);
};

export default FAQ;
