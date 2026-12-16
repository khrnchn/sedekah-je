"use client";
import { Check, Heart, Share2, Info } from "lucide-react";
import posthog from "posthog-js";
import { useEffect, useState, useRef } from "react";
import { toast } from "sonner";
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
import { opens, closes, platforms } from "@/lib/ramadan-voting";
import { record, refreshBoard, vote } from "./actions";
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
	const focus = initial.rows.find((m) => m.id === focusId);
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
	const filtered = rows.filter(
		(m) =>
			(!state || m.state === state) &&
			(tab === "rank" ||
				[m.name, m.city]
					.join(" ")
					.toLowerCase()
					.includes(query.trim().toLowerCase())),
	);
	if (tab === "search")
		filtered.sort(
			(a, b) =>
				Number(b.id === focusId) - Number(a.id === focusId) ||
				Number(mine.includes(b.id)) - Number(mine.includes(a.id)) ||
				a.name.localeCompare(b.name),
		);
	const total = (key: "votes" | "shares") =>
		rows.reduce((s, m) => s + m[key], 0);
	return (
		<>
			<section className="rounded-2xl border bg-primary/5 p-5 sm:p-8">
				<p className="text-xs font-semibold uppercase tracking-widest text-primary">
					Ramadan 2027
				</p>
				<h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
					30 Masjid, Pilihan Anda.
				</h1>
				<p className="mt-2 text-sm">
					{now >= closes
						? "Keputusan akhir"
						: now < opens
							? "Undian dibuka pada 17 Disember 2026"
							: data.paused
								? "Undian dijeda"
								: Math.ceil((closes - now) / 86400000) +
									" hari lagi untuk mengundi"}
				</p>
				<div className="my-5 grid grid-cols-3 gap-1 border-y py-4">
					{[
						["Undian", total("votes")],
						["Pengundi", data.voters],
						["Perkongsian", total("shares")],
					].map(([label, value]) => (
						<div key={label}>
							<strong className="block text-xl tabular-nums">
								{value.toLocaleString("en-US")}
							</strong>
							<span className="text-xs text-muted-foreground">{label}</span>
						</div>
					))}
				</div>
				<details className="text-sm">
					<summary className="cursor-pointer font-medium">
						Cara pemilihan dan pengiraan <Info className="inline size-4" />
					</summary>
					<p className="my-2">
						Log masuk dengan Google untuk memilih sehingga tiga masjid berbeza.
						Tarik balik undian untuk menukar pilihan sehingga 31 Januari 2027,
						11.59 malam waktu Malaysia.
					</p>
					<p>
						Sembilan masjid teratas seluruh negara akan diketengahkan pada 10
						malam terakhir. Malam ke-27 ialah Pilihan Admin. Baki 20 masjid
						dipilih mengikut giliran negeri, dengan keutamaan kepada negeri yang
						belum diwakili. Jika seri, masjid yang mencapai jumlah undian itu
						dahulu didahulukan.
					</p>
				</details>
				<details className="group relative mt-2 text-sm">
					<summary className="cursor-pointer text-muted-foreground">
						Apa itu perkongsian?
					</summary>
					<p role="tooltip" className="mt-1">
						Kami mengira klik WhatsApp atau X, salinan pautan dan perkongsian
						peranti yang berjaya, sekali setiap 10 minit bagi setiap masjid dan
						pelayar. Ini tidak mengesahkan penghantaran mesej atau menambah
						undian.
					</p>
				</details>
			</section>
			<div className="flex items-center gap-2 font-semibold" aria-live="polite">
				Undian anda <span className="mr-auto">{mine.length}/3</span>
				{[0, 1, 2].map((i) => (
					<Heart
						key={i}
						className={
							i < mine.length
								? "size-5 fill-primary text-primary"
								: "size-5 text-muted-foreground"
						}
					/>
				))}
			</div>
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
			<div className="flex flex-col gap-2 sm:flex-row">
				{tab === "search" && (
					<Input
						aria-label="Cari masjid"
						placeholder="Cari nama masjid atau bandar…"
						value={query}
						onChange={(e) => search(e.target.value)}
					/>
				)}
				<select
					aria-label="Negeri"
					className="rounded-md border bg-background px-3 py-2 text-sm"
					value={state}
					onChange={(e) => filter(e.target.value)}
				>
					<option value="">Semua negeri</option>
					{[...new Set(rows.map((m) => m.state))].sort().map((s) => (
						<option key={s}>{s}</option>
					))}
				</select>
			</div>
			<div className="grid gap-3">
				{filtered.slice(0, limit).map((m, i) => {
					const picked = mine.includes(m.id);
					return (
						<article
							className="min-w-0 rounded-xl border bg-card p-4 shadow-sm"
							key={m.id}
						>
							{m.votes > 0 && m.rank <= 9 && (
								<span className="text-xs font-semibold text-primary">
									10 Malam Terakhir · #{m.rank} Malaysia
								</span>
							)}
							<h2 className="font-semibold [overflow-wrap:anywhere]">
								{tab === "rank" && "#" + (i + 1) + " "}
								{m.name}
							</h2>
							<p className="text-sm text-muted-foreground">
								{m.city}, {m.state}
							</p>
							<div className="mt-4 flex flex-wrap items-center gap-2">
								<span className="mr-auto text-sm">
									{m.votes} undian · {m.shares} perkongsian
								</span>
								{active && (
									<Button
										aria-pressed={picked}
										disabled={pending || (!picked && mine.length >= 3)}
										aria-label={`${picked ? "Tarik balik undian" : data.authenticated ? "Undi" : "Log masuk untuk undi"} ${m.name}`}
										onClick={() => choose(m, picked)}
										variant={picked ? "secondary" : "default"}
									>
										{picked ? (
											<>
												<Check />
												Tarik balik
											</>
										) : data.authenticated ? (
											"Undi"
										) : (
											"Log masuk untuk undi"
										)}
									</Button>
								)}
								<Button
									variant="outline"
									aria-label={`Kongsi ${m.name}`}
									onClick={() => open({ m, thanks: false })}
								>
									<Share2 />
									Kongsi
								</Button>
							</div>
						</article>
					);
				})}
			</div>
			{!filtered.length && <p>Tiada masjid ditemui.</p>}
			{limit < filtered.length && (
				<Button variant="outline" onClick={() => show(limit + 24)}>
					Papar lagi
				</Button>
			)}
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
