"use client";
import { Check, ChevronDown, Search, Share2, X } from "lucide-react";
import Link from "next/link";
import posthog from "posthog-js";
import { useEffect, useState, useRef } from "react";
import { toast } from "sonner";
import FilterState from "@/components/filter-state";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogTitle,
	DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { signInWithGoogle } from "@/lib/auth-client";
import {
	closes,
	opens,
	platforms,
	ramadan,
	scheduledWinners,
	winnerNights,
} from "@/lib/ramadan-voting";
import { capitalizeWords, cn } from "@/lib/utils";
import { record, refreshBoard, vote } from "./actions";
import Moons from "./moons";
import { votingShareText } from "./share-text";
type Data = Awaited<ReturnType<typeof refreshBoard>>;
type Mosque = Data["rows"][number];
let fallback: string;
function token() {
	fallback ??= crypto.randomUUID();
	try {
		const id = localStorage.getItem("ramadan27") || fallback;
		localStorage.setItem("ramadan27", id);
		return id;
	} catch {
		return fallback;
	}
}
function capture(event: string, m: Mosque, source: string, platform?: string) {
	posthog.capture("ramadhan_" + event, {
		campaign_year: 2027,
		institution_id: m.id,
		state: m.state,
		platform,
		source,
	});
}
export default function Ballot({
	initial,
	focusId,
	confirm,
}: {
	initial: Data;
	focusId?: number;
	confirm?: boolean;
}) {
	const [data, set] = useState(initial);
	const [state, filter] = useState("");
	const [query, search] = useState("");
	const [tab, switchTab] = useState("search");
	const [limit, show] = useState(8);
	const [pending, busy] = useState(false);
	const [prompt, open] = useState<{ m: Mosque; thanks: boolean } | null>(null);
	const seen = useRef(false);
	const source = focusId ? "link" : tab;
	const { rows, mine, now } = data;
	const topNights = winnerNights(data.duration);
	const focus = rows.find((m) => m.id === focusId);
	useEffect(() => {
		const ref = new URLSearchParams(location.search).get("r27");
		if (!seen.current && focus && ref && platforms.includes(ref)) {
			seen.current = true;
			capture("referral_visit", focus, "link", ref);
			void record(focus.id, "visit", ref, token()).catch(() => {});
		}
	}, [focus]);
	useEffect(() => {
		function refresh() {
			if (!document.hidden)
				void refreshBoard()
					.then(set)
					.catch(() => toast.error("Tak dapat muat kedudukan terkini."));
		}
		const timer = setInterval(refresh, 30000);
		document.addEventListener("visibilitychange", refresh);
		return () => {
			clearInterval(timer);
			document.removeEventListener("visibilitychange", refresh);
		};
	}, []);
	async function choose(m: Mosque, remove: boolean) {
		busy(true);
		try {
			if (!data.authenticated) {
				await signInWithGoogle("/ramadhan/undi/" + m.slug + "?undi=1");
				return;
			}
			const result = await vote(m.id, remove, token());
			if (!result) toast.error("Tak berjaya. Semak semula pilihan anda.");
			else {
				capture(remove ? "vote_removed" : "vote_cast", m, source);
				if (!remove) {
					open({ m, thanks: true });
					capture("share_prompt_viewed", m, source);
					if (result.platform)
						capture("referral_vote", m, source, result.platform);
				} else toast.success("Undian dibatalkan.");
			}
			set(await refreshBoard());
		} catch {
			toast.error("Ada masalah tadi. Cuba lagi.");
		} finally {
			busy(false);
		}
	}
	async function share(m: Mosque, platform: string) {
		const url =
			location.origin + "/ramadhan/undi/" + m.slug + "?r27=" + platform;
		const voted = mine.includes(m.id) || prompt?.thanks;
		const text = votingShareText(
			capitalizeWords(m.name),
			platform,
			Boolean(voted),
			now >= closes,
		);
		try {
			if (platform === "copy") {
				await navigator.clipboard.writeText(url);
				toast.success("Pautan disalin.");
			} else if (platform === "native") await navigator.share!({ text, url });
			else
				window.open(
					(platform === "x"
						? "https://twitter.com/intent/tweet?text="
						: "https://wa.me/?text=") + encodeURIComponent(text + "\n" + url),
					"_blank",
					"noopener,noreferrer",
				);
		} catch (e) {
			if (!(e instanceof Error && e.name === "AbortError"))
				toast.error("Tak dapat kongsi pautan. Cuba lagi.");
			return;
		}
		capture("share_action", m, prompt?.thanks ? "prompt" : source, platform);
		if (await record(m.id, "share", platform, token()).catch(() => false))
			set(await refreshBoard().catch(() => data));
	}
	const active = now >= opens && now < closes && !data.paused;
	const leaders = rows.filter((m) => m.votes > 0);
	const winners = scheduledWinners(leaders);
	// "an nur", "an-nur" and "annur" should all find the same mosque.
	const plain = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
	const filtered = (tab === "rank" ? leaders : rows).filter(
		(m) =>
			(!state || m.state === state) &&
			plain(m.name + m.city).includes(plain(query)),
	);
	if (tab === "search") filtered.sort((a, b) => a.name.localeCompare(b.name));
	const total = (key: "votes" | "shares") =>
		rows.reduce((s, m) => s + m[key], 0);
	const row = (m: Mosque, position?: number) => {
		const picked = mine.includes(m.id);
		const details = [
			m.votes > 0 && `${m.votes} undian`,
			m.shares > 0 && `${m.shares} kali dikongsi`,
		].filter(Boolean);
		return (
			<>
				{position && (
					<span
						className={cn(
							"grid size-8 shrink-0 place-items-center rounded-full text-sm font-extrabold tabular-nums",
							m.rank <= 9
								? "bg-primary text-primary-foreground"
								: "bg-muted text-foreground",
						)}
					>
						{position}
					</span>
				)}
				<div className="min-w-0 flex-1">
					<h3 className="text-sm font-semibold text-foreground [overflow-wrap:anywhere] sm:text-base">
						{capitalizeWords(m.name)}
					</h3>
					<p className="text-xs text-muted-foreground sm:text-sm">
						{capitalizeWords(m.city)}, {m.state}
					</p>
					{details.length > 0 && (
						<p className="mt-0.5 text-xs tabular-nums text-foreground">
							{details.join(" · ")}
							{m.votes > 0 && m.rank <= 9 && (
								<span className="font-semibold text-primary">
									{" "}
									· #{m.rank} Malaysia
								</span>
							)}
						</p>
					)}
				</div>
				<Button
					variant="ghost"
					className="size-10 shrink-0 gap-2 p-0 text-muted-foreground sm:w-auto sm:px-3"
					aria-label={`Kongsi ${m.name}`}
					onClick={() => open({ m, thanks: false })}
				>
					<Share2 className="size-4" aria-hidden />
					<span className="hidden sm:inline">Kongsi</span>
				</Button>
				{active && (
					<Button
						aria-pressed={picked}
						disabled={pending || (!picked && mine.length >= 3)}
						aria-label={`${picked ? "Batalkan undian untuk" : data.authenticated ? "Undi" : "Log masuk untuk undi"} ${m.name}`}
						onClick={() => choose(m, picked)}
						variant={picked ? "secondary" : "default"}
						className="min-w-20 shrink-0 gap-1.5 px-3"
					>
						{picked && <Check className="size-4" aria-hidden />}
						{picked ? "Dah undi" : "Undi"}
					</Button>
				)}
			</>
		);
	};
	return (
		<>
			<p className="!mt-4 flex flex-wrap items-baseline gap-x-5 gap-y-1 text-sm">
				{now < closes && (
					<span className="flex items-baseline gap-1.5">
						<strong className="text-2xl font-extrabold tabular-nums tracking-[-0.03em] text-primary">
							{Math.ceil((ramadan - now) / 86400000)}
						</strong>
						hari lagi ke Ramadan
					</span>
				)}
				<span>
					{now >= closes
						? "Keputusan akhir"
						: now < opens
							? "Undian dibuka pada 17 Disember 2026"
							: data.paused
								? "Undian ditutup sementara"
								: "Undi sampai 7 Februari"}
				</span>
			</p>
			{focus && (
				<section
					aria-labelledby="masjid-ini"
					className="rounded-xl border border-primary bg-card p-4 ring-1 ring-primary"
				>
					<h2 id="masjid-ini" className="sr-only">
						Undi masjid ini
					</h2>
					{active && !mine.includes(focus.id) && mine.length === 3 ? (
						<p className="mb-3 text-sm font-semibold">
							Anda dah guna 3 undian. Batalkan satu dulu untuk undi masjid ini.
						</p>
					) : active &&
					  confirm &&
					  data.authenticated &&
					  !mine.includes(focus.id) ? (
						<p className="mb-3 text-sm font-semibold">
							Satu langkah lagi. Tekan Undi untuk sahkan undian anda.
						</p>
					) : null}
					<div className="flex items-center gap-2 sm:gap-3">{row(focus)}</div>
				</section>
			)}
			<div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-8">
				<section
					aria-labelledby="senarai-masjid"
					className="order-1 min-w-0 lg:order-none"
				>
					<h2 id="senarai-masjid" className="sr-only">
						Senarai masjid
					</h2>
					<div className="sticky top-0 z-20 -mx-4 space-y-2.5 bg-background/95 px-4 pb-3 pt-1 backdrop-blur sm:mx-0 sm:px-0 lg:pt-0">
						<Tabs
							value={tab}
							onValueChange={(v) => {
								switchTab(v);
								show(8);
							}}
						>
							<TabsList className="grid w-full grid-cols-2">
								<TabsTrigger value="search">Cari Masjid</TabsTrigger>
								<TabsTrigger value="rank">Kedudukan</TabsTrigger>
							</TabsList>
						</Tabs>
						<div className="flex gap-2">
							<Input
								type="search"
								startIcon={Search}
								aria-label="Cari masjid atau bandar"
								placeholder="Masjid/bandar…"
								value={query}
								onChange={(e) => {
									search(e.target.value);
									show(8);
								}}
							/>
							<FilterState
								initialState={state}
								onStateChange={(s) => {
									filter(s);
									show(8);
								}}
								className="w-auto max-w-[45%] shrink-0"
								triggerClassName="h-10 gap-2 bg-card"
							/>
						</div>
						{active && mine.length === 3 && (
							<p className="text-sm">
								Anda dah guna 3 undian. Batalkan satu dulu untuk tukar pilihan.
							</p>
						)}
					</div>
					{filtered.length > 0 ? (
						<ol className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
							{filtered.slice(0, limit).map((m, i) => (
								<li
									key={m.id}
									className={cn(
										"flex items-center gap-2 px-4 py-3 sm:gap-3 sm:px-5",
										mine.includes(m.id) && "bg-primary/5",
									)}
								>
									{row(m, tab === "rank" ? i + 1 : undefined)}
								</li>
							))}
						</ol>
					) : (
						<div className="rounded-xl border border-dashed border-border px-5 py-12 text-center">
							<p className="font-semibold">
								{tab === "rank" && !leaders.length
									? "Belum ada undian"
									: "Tiada masjid dijumpai."}
							</p>
							{tab === "rank" && !leaders.length && active && (
								<p className="mt-1 text-sm text-muted-foreground">
									Undi sekarang, masjid pilihan anda terus naik nombor 1.
								</p>
							)}
							{(query || state) && (
								<>
									<p className="mx-auto mt-1 max-w-[44ch] text-sm text-muted-foreground">
										Cuba ejaan lain atau cari di semua negeri. Hanya masjid yang
										sudah ada QR boleh diundi.
									</p>
									<div className="mt-4 flex flex-wrap justify-center gap-2">
										<Button
											variant="outline"
											onClick={() => {
												search("");
												filter("");
												show(8);
											}}
										>
											Set semula
										</Button>
										<Button asChild variant="ghost">
											<Link href="/contribute">Hantar QR masjid</Link>
										</Button>
									</div>
								</>
							)}
						</div>
					)}
					{limit < filtered.length && (
						<Button
							variant="outline"
							className="mt-4 w-full"
							onClick={() => show(limit + 24)}
						>
							Lihat lagi
						</Button>
					)}
				</section>
				<aside className="contents lg:sticky lg:top-6 lg:block lg:space-y-4">
					<section
						aria-labelledby="undian-anda"
						className="order-2 rounded-xl border border-border bg-card p-4"
					>
						<div className="flex items-baseline justify-between">
							<h2
								id="undian-anda"
								className="text-lg font-bold tracking-[-0.015em]"
							>
								Undian anda
							</h2>
							<span
								aria-live="polite"
								className="text-sm font-semibold tabular-nums text-muted-foreground"
							>
								{mine.length}/3
							</span>
						</div>
						{data.authenticated ? (
							<ol className="mt-3 space-y-2">
								{[0, 1, 2].map((i) => {
									const m = rows.find((r) => r.id === mine[i]);
									return (
										<li
											key={i}
											className={cn(
												"flex min-h-11 items-center gap-2 rounded-lg border pl-3 text-sm",
												m
													? "border-primary/30 bg-primary/10 font-semibold"
													: "border-dashed border-border text-muted-foreground",
											)}
										>
											<span className="min-w-0 flex-1 py-2 [overflow-wrap:anywhere]">
												{m ? capitalizeWords(m.name) : `Pilihan ${i + 1}`}
											</span>
											{m && active && (
												<Button
													variant="ghost"
													size="icon"
													disabled={pending}
													aria-label={`Batalkan undian untuk ${m.name}`}
													onClick={() => choose(m, true)}
												>
													<X className="size-4" aria-hidden />
												</Button>
											)}
										</li>
									);
								})}
							</ol>
						) : (
							<>
								<p className="mt-1 text-sm text-muted-foreground">
									Satu akaun Google boleh undi maksimum 3 masjid.
								</p>
								{active && (
									<Button
										className="mt-3 w-full"
										disabled={pending}
										onClick={async () => {
											busy(true);
											try {
												await signInWithGoogle(
													"/ramadhan/undi" + (focus ? "/" + focus.slug : ""),
												);
											} catch {
												toast.error("Ada masalah tadi. Cuba lagi.");
											} finally {
												busy(false);
											}
										}}
									>
										Log masuk untuk undi
									</Button>
								)}
							</>
						)}
						{active && mine.length === 3 && (
							<p className="mt-3 text-xs text-muted-foreground">
								Nak tukar pilihan? Batalkan satu undian dulu.
							</p>
						)}
					</section>
					<div className="order-4 divide-y divide-border rounded-xl border border-border bg-card text-sm">
						<details className="group">
							<summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 py-3 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
								Macam mana masjid dipilih?
								<ChevronDown
									className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
									aria-hidden
								/>
							</summary>
							<div className="space-y-2 px-4 pb-4 text-muted-foreground">
								<p>
									Log masuk dengan Google. Satu akaun boleh undi maksimum tiga
									masjid berbeza. Nak tukar pilihan? Batalkan satu undian dulu,
									kemudian undi masjid lain. Undian ditutup pada 7 Februari
									2027, 6 petang, sebelum Maghrib pertama Ramadan. Masjid
									terpilih terus ditetapkan selepas itu.
								</p>
								<p>
									Sembilan masjid dengan undian paling banyak di seluruh
									Malaysia dapat tempat pada 10 malam terakhir. Empat masjid
									teratas mendapat giliran pada malam ke-21, ke-23, ke-25 dan
									ke-29. Keempat-empat malam ini setara. Kedudukan undian tidak
									menentukan giliran antara empat masjid ini. Malam ke-27 ialah
									Pilihan Admin. QR setiap masjid dipaparkan mulai waktu
									Maghrib.
								</p>
								<p>
									20 masjid lagi dipilih ikut giliran negeri. Negeri yang tiada
									masjid dalam 9 teratas dapat dulu, satu masjid setiap negeri.
									Lepas itu, semua negeri ambil giliran sampai 20 tempat penuh.
									Dalam setiap negeri, masjid dengan undian paling banyak
									dipilih dulu. Masjid perlu ada sekurang-kurangnya satu undian.
									Kalau masih ada tempat kosong, admin akan pilih.
								</p>
								<p>
									Kalau jumlah undian sama, masjid yang capai jumlah itu dulu
									dapat kedudukan lebih tinggi.
								</p>
								<p>
									Ramadan dijangka bermula pada 8 Februari 2027. Kalau Ramadan
									29 hari, giliran masjid di tempat kesembilan berubah daripada
									malam ke-30 kepada malam ke-20.
								</p>
							</div>
						</details>
						<details className="group">
							<summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 py-3 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
								Macam mana jumlah kongsi dikira?
								<ChevronDown
									className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
									aria-hidden
								/>
							</summary>
							<p className="px-4 pb-4 text-muted-foreground">
								Kami kira apabila anda tekan WhatsApp atau X, salin pautan, atau
								berjaya kongsi cara lain. Bagi masjid yang sama pada pelayar web
								yang sama, kami kira sekali sahaja setiap 10 minit. Kongsi tak
								menambah undian. Kami juga tak dapat pastikan mesej itu
								betul-betul dihantar.
							</p>
						</details>
					</div>
				</aside>
				<section className="order-3 min-w-0 rounded-2xl bg-[oklch(0.29_0.045_195)] text-white dark:border dark:border-border dark:bg-[oklch(0.25_0.04_200)] lg:order-first lg:col-span-2">
					<div className="grid gap-5 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] lg:items-center lg:gap-10 lg:p-8">
						<div>
							<h2 className="text-balance text-xl font-extrabold leading-tight tracking-[-0.025em] sm:text-3xl">
								30 malam Ramadan. Masjid mana yang terpilih?
							</h2>
							<ul className="mt-3 max-w-[48ch] space-y-2 text-sm text-white/80">
								{[
									[9, "undian paling banyak, untuk 10 malam terakhir"],
									[20, "ikut giliran negeri, walaupun bukan 9 teratas"],
									[1, "Pilihan Admin, untuk malam ke-27"],
								].map(([count, rule]) => (
									<li key={count} className="flex gap-2">
										<strong className="w-5 shrink-0 tabular-nums text-white">
											{count}
										</strong>
										{rule}
									</li>
								))}
							</ul>
							<p className="mt-3 text-sm text-white/80">
								Tekan gambar bulan untuk lihat kedudukan setakat ini.
							</p>
							<p className="mt-3 text-xs tabular-nums text-white/75">
								{leaders.length
									? `${total("votes").toLocaleString("en-US")} undian daripada ${data.voters.toLocaleString("en-US")} orang · ${total("shares").toLocaleString("en-US")} kali dikongsi`
									: active
										? "Belum ada undian. Jadi yang pertama!"
										: "Belum ada undian."}
							</p>
						</div>
						<Moons
							winners={winners}
							topNights={topNights}
							initialNight={
								topNights[winners.findIndex((m) => m.id === focusId)]
							}
						/>
					</div>
				</section>
			</div>
			<Dialog open={!!prompt} onOpenChange={() => open(null)}>
				{prompt && (
					<DialogContent className="max-h-[90dvh] max-w-[min(26rem,92vw)] overflow-y-auto">
						<DialogTitle>
							{prompt.thanks
								? "Terima kasih! Undian anda dah masuk."
								: "Kongsi masjid ini"}
						</DialogTitle>
						<DialogDescription className="[overflow-wrap:anywhere]">
							{capitalizeWords(prompt.m.name)}
							{now < closes &&
								" · Jom ajak keluarga dan kawan-kawan undi sekali."}
						</DialogDescription>
						{platforms.map((p, i) =>
							p === "native" && !navigator.share ? null : (
								<Button
									key={p}
									variant={i ? "outline" : "default"}
									onClick={() => share(prompt.m, p)}
								>
									{
										[
											"Kongsi ke WhatsApp",
											"Kongsi ke X",
											"Salin pautan",
											"Kongsi cara lain",
										][i]
									}
								</Button>
							),
						)}
						<Button variant="ghost" onClick={() => open(null)}>
							{active ? "Kembali ke senarai" : "Tutup"}
						</Button>
					</DialogContent>
				)}
			</Dialog>
		</>
	);
}
