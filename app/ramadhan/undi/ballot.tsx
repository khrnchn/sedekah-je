"use client";
import { Check, ChevronDown, Search, Share2, X } from "lucide-react";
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
import { closes, opens, platforms, ramadan } from "@/lib/ramadan-voting";
import { capitalizeWords, cn } from "@/lib/utils";
import { record, refreshBoard, vote } from "./actions";
import Moons, { topNights } from "./moons";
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
}: {
	initial: Data;
	focusId?: number;
}) {
	const [data, set] = useState(initial);
	const [state, filter] = useState("");
	const [query, search] = useState("");
	const [tab, switchTab] = useState("search");
	const [limit, show] = useState(24);
	const [pending, busy] = useState(false);
	const [prompt, open] = useState<{ m: Mosque; thanks: boolean } | null>(null);
	const seen = useRef(false);
	const source = focusId ? "link" : tab;
	const { rows, mine, now } = data;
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
					.catch(() => toast.error("Gagal mengemas kini kedudukan."));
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
				await signInWithGoogle("/ramadhan/undi/" + m.slug);
				return;
			}
			const result = await vote(m.id, remove, token());
			if (!result)
				toast.error("Undian tidak dapat dikemas kini. Semak pilihan anda.");
			else {
				capture(remove ? "vote_removed" : "vote_cast", m, source);
				if (!remove) {
					open({ m, thanks: true });
					capture("share_prompt_viewed", m, source);
					if (result.platform)
						capture("referral_vote", m, source, result.platform);
				} else toast.success("Undian ditarik balik.");
			}
			set(await refreshBoard());
		} catch {
			toast.error("Sila cuba lagi.");
		} finally {
			busy(false);
		}
	}
	async function share(m: Mosque, platform: string) {
		const url =
			location.origin + "/ramadhan/undi/" + m.slug + "?r27=" + platform;
		const text =
			(mine.includes(m.id) || prompt?.thanks
				? "🕌 Saya dah undi "
				: "🕌 Jom undi ") +
			m.name +
			"!\n\nJom bantu masjid ini terpilih dalam kempen 30 Hari 30 QR Ramadan 2027. Sembilan masjid teratas akan ditampilkan pada 10 malam terakhir.\n\nUndi di sini 👇";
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
				toast.error("Gagal berkongsi pautan.");
			return;
		}
		capture("share_action", m, prompt?.thanks ? "prompt" : source, platform);
		if (await record(m.id, "share", platform, token()).catch(() => false))
			set(await refreshBoard().catch(() => data));
	}
	const active = now >= opens && now < closes && !data.paused;
	const leaders = rows.filter((m) => m.votes > 0);
	const filtered = (tab === "rank" ? leaders : rows).filter(
		(m) =>
			(!state || m.state === state) &&
			[m.name, m.city]
				.join(" ")
				.toLowerCase()
				.includes(query.trim().toLowerCase()),
	);
	if (tab === "search") filtered.sort((a, b) => a.name.localeCompare(b.name));
	const total = (key: "votes" | "shares") =>
		rows.reduce((s, m) => s + m[key], 0);
	const row = (m: Mosque, position?: number) => {
		const picked = mine.includes(m.id);
		const details = [
			m.votes > 0 && `${m.votes} undian`,
			m.shares > 0 && `${m.shares} perkongsian`,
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
						aria-label={`${picked ? "Tarik balik undian" : data.authenticated ? "Undi" : "Log masuk untuk undi"} ${m.name}`}
						onClick={() => choose(m, picked)}
						variant={picked ? "secondary" : "default"}
						className="min-w-20 shrink-0 gap-1.5 px-3"
					>
						{picked && <Check className="size-4" aria-hidden />}
						{picked ? "Diundi" : "Undi"}
					</Button>
				)}
			</>
		);
	};
	return (
		<>
			{focus && (
				<div className="flex items-center gap-2 rounded-xl border border-primary bg-card p-4 ring-1 ring-primary sm:gap-3">
					{row(focus)}
				</div>
			)}
			<section className="rounded-2xl bg-[oklch(0.29_0.045_195)] text-white dark:border dark:border-border dark:bg-[oklch(0.25_0.04_200)]">
				<div className="grid gap-5 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] lg:items-center lg:gap-10 lg:p-8">
					<div>
						<h2 className="text-balance text-xl font-extrabold leading-tight tracking-[-0.025em] sm:text-3xl">
							30 malam, 30 masjid. Siapa yang akan mengisinya?
						</h2>
						<p className="mt-2 max-w-[48ch] text-sm text-white/80">
							Sembilan masjid dengan undian terbanyak mengisi 10 malam terakhir.
							Tekan mana-mana bulan untuk lihat kedudukan semasa.
						</p>
						<p className="mt-4 text-sm font-semibold">
							{now >= closes
								? "Keputusan akhir"
								: now < opens
									? "Undian dibuka pada 17 Disember 2026"
									: data.paused
										? "Undian dijeda"
										: `${Math.ceil((closes - now) / 86400000)} hari lagi untuk mengundi`}
							{now < ramadan &&
								` · ${Math.ceil((ramadan - now) / 86400000)} hari ke Ramadan`}
						</p>
						<p className="mt-1 text-xs tabular-nums text-white/75">
							{leaders.length
								? `${total("votes").toLocaleString("en-US")} undian · ${data.voters.toLocaleString("en-US")} pengundi · ${total("shares").toLocaleString("en-US")} perkongsian`
								: active
									? "Belum ada undian. Jadi yang pertama!"
									: "Belum ada undian."}
						</p>
					</div>
					<Moons
						leaders={leaders}
						initialNight={
							focus && focus.votes > 0 ? topNights[focus.rank - 1] : undefined
						}
					/>
				</div>
			</section>
			<div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-8">
				<aside className="contents lg:sticky lg:top-6 lg:order-last lg:block lg:space-y-4">
					<section
						aria-labelledby="undian-anda"
						className="rounded-xl border border-border bg-card p-4"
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
													aria-label={`Tarik balik undian ${m.name}`}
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
									Pilih sehingga 3 masjid. Satu akaun Google, tiga undian.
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
												toast.error("Sila cuba lagi.");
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
								Tarik balik satu undian untuk menukar pilihan.
							</p>
						)}
					</section>
					<div className="order-last divide-y divide-border rounded-xl border border-border bg-card text-sm">
						<details className="group">
							<summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 py-3 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
								Cara pemilihan dan pengiraan
								<ChevronDown
									className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
									aria-hidden
								/>
							</summary>
							<div className="space-y-2 px-4 pb-4 text-muted-foreground">
								<p>
									Log masuk dengan Google untuk memilih sehingga tiga masjid
									berbeza. Tarik balik undian untuk menukar pilihan sehingga 31
									Januari 2027, 11.59 malam waktu Malaysia.
								</p>
								<p>
									Sembilan masjid teratas seluruh negara akan diketengahkan pada
									10 malam terakhir. Malam ke-27 ialah Pilihan Admin. Baki 20
									masjid dipilih mengikut giliran negeri, dengan keutamaan
									kepada negeri yang belum diwakili. Jika seri, masjid yang
									mencapai jumlah undian itu dahulu didahulukan.
								</p>
								<p>
									Ramadan dijangka bermula pada 8 Februari 2027. Susunan malam
									mungkin berubah jika Ramadan 29 hari.
								</p>
							</div>
						</details>
						<details className="group">
							<summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 py-3 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
								Apa itu perkongsian?
								<ChevronDown
									className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
									aria-hidden
								/>
							</summary>
							<p className="px-4 pb-4 text-muted-foreground">
								Kami mengira klik WhatsApp atau X, salinan pautan dan
								perkongsian peranti yang berjaya, sekali setiap 10 minit bagi
								setiap masjid dan pelayar. Ini tidak mengesahkan penghantaran
								mesej atau menambah undian.
							</p>
						</details>
					</div>
				</aside>
				<section aria-label="Senarai masjid" className="min-w-0">
					<div className="sticky top-0 z-20 -mx-4 space-y-2.5 bg-background/95 px-4 pb-3 pt-1 backdrop-blur sm:mx-0 sm:px-0 lg:pt-0">
						<Tabs
							value={tab}
							onValueChange={(v) => {
								switchTab(v);
								show(24);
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
								aria-label="Cari masjid"
								placeholder="Cari masjid atau bandar…"
								value={query}
								onChange={(e) => {
									search(e.target.value);
									show(24);
								}}
							/>
							<FilterState
								initialState={state}
								onStateChange={(s) => {
									filter(s);
									show(24);
								}}
								className="w-auto max-w-[45%] shrink-0"
								triggerClassName="h-10 gap-2 bg-card"
							/>
						</div>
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
									: "Tiada masjid ditemui."}
							</p>
							{tab === "rank" && !leaders.length && active && (
								<p className="mt-1 text-sm text-muted-foreground">
									Undian pertama akan terus memimpin carta ini.
								</p>
							)}
						</div>
					)}
					{limit < filtered.length && (
						<Button
							variant="outline"
							className="mt-4 w-full"
							onClick={() => show(limit + 24)}
						>
							Papar lagi
						</Button>
					)}
				</section>
			</div>
			<Dialog open={!!prompt} onOpenChange={() => open(null)}>
				{prompt && (
					<DialogContent className="max-h-[90dvh] max-w-[min(26rem,92vw)] overflow-y-auto">
						<DialogTitle>
							{prompt.thanks
								? "Terima kasih kerana mengundi!"
								: "Kongsi masjid"}
						</DialogTitle>
						<DialogDescription className="[overflow-wrap:anywhere]">
							{prompt.m.name} · Jom ajak keluarga dan rakan-rakan untuk turut
							mengundi.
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
											"Kongsi melalui peranti",
										][i]
									}
								</Button>
							),
						)}
						<Button variant="ghost" onClick={() => open(null)}>
							{active ? "Teruskan mengundi" : "Tutup"}
						</Button>
					</DialogContent>
				)}
			</Dialog>
		</>
	);
}
