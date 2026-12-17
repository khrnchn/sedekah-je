"use client";
import { useState, type ReactNode, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { campaignDate, days } from "@/lib/ramadan-voting";
import { control } from "../_lib/actions";
import type { dashboard } from "../_lib/dashboard";

export function Dashboard({
	data,
	children,
}: {
	data: Awaited<ReturnType<typeof dashboard>>;
	children: ReactNode;
}) {
	const {
		rows,
		session: s,
		preview,
		prayers,
		metrics,
		trends,
		channels,
		bursts,
		excluded,
	} = data;
	const [duration, setDuration] = useState<29 | 30>(
		s.duration === 29 ? 29 : 30,
	);
	const [state, filter] = useState("");
	const [pending, start] = useTransition();
	function submit(form: FormData) {
		start(async () => {
			const result = await control(form);
			if (result.ok) toast.success(result.message);
			else toast.error(result.message);
		});
	}
	const [sort, order] = useState("shares");
	const stats = new Map(metrics.map((m) => [m.mosque, m]));
	const ranked = rows
		.map((m) => ({
			...m,
			visits: stats.get(m.id)?.visits ?? 0,
			conversions: stats.get(m.id)?.conversions ?? 0,
		}))
		.sort((a, b) =>
			sort === "shares"
				? b.shares - a.shares
				: sort === "visits"
					? b.visits - a.visits
					: b.conversions - a.conversions,
		);
	const dates = [...days, 31];
	const missing = dates.some(
		(d) => !prayers.some((p) => p.evening === campaignDate(d - 1)),
	);
	return (
		<Tabs defaultValue="calendar" className="min-w-0 [overflow-wrap:anywhere]">
			<TabsList>
				<TabsTrigger value="calendar">Kalendar</TabsTrigger>
				<TabsTrigger value="vote">Pengundian</TabsTrigger>
				<TabsTrigger value="stats">Analitik</TabsTrigger>
			</TabsList>
			<TabsContent value="calendar" className="space-y-5">
				<h2 className="font-semibold">
					Kalendar {s.active ? "aktif" : "draf"} · {s.duration} hari · WLY01
				</h2>
				<form action={submit}>
					<fieldset
						className="flex flex-wrap items-center gap-3"
						disabled={pending}
					>
						<select
							aria-label="Tempoh Ramadan"
							className="rounded border bg-background p-2"
							name="duration"
							value={duration}
							onChange={(e) => setDuration(e.target.value === "29" ? 29 : 30)}
						>
							<option value="30">30 hari</option>
							<option value="29">29 hari + 1 Syawal</option>
						</select>
						<label>
							<input name="confirm" type="checkbox" /> Gantikan jadual sedia ada
						</label>
						<Button name="action" value="generate" disabled={!s.frozenAt}>
							Jana kalendar
						</Button>
						<Button
							name="action"
							value="activate"
							disabled={s.active || !s.generated || missing}
						>
							Aktifkan
						</Button>
						<Button variant="outline" name="action" value="refresh">
							Muat semula Waktu Solat
						</Button>
					</fieldset>
				</form>
				{!s.active && (
					<p className="text-sm text-muted-foreground">
						Undian tamat pada 7 Februari 2027, 6 petang. Sistem terus jana dan
						aktifkan kalendar selepas itu. Malam yang masih kosong perlu diisi
						secara manual.
					</p>
				)}
				{missing && <p role="alert">Jadual Maghrib tidak lengkap.</p>}
				<details>
					<summary className="cursor-pointer">
						Pratonton pilihan dan pembetulan Maghrib Kuala Lumpur
					</summary>
					{dates.map((d) => {
						const date = campaignDate(d - 1);
						const prayer = prayers.find((p) => p.evening === date);
						return (
							<form
								action={submit}
								key={d}
								className="flex flex-wrap items-center gap-2 border-b py-2 text-sm"
							>
								<span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
									{d === 31
										? "Tamat"
										: d === 27
											? "🔒 Pilihan Admin"
											: d +
												" · " +
												(rows.find((r) => r.id === preview[duration][d])
													?.name ?? "Isi secara manual")}
								</span>
								<input type="hidden" name="evening" value={date} />
								{date} {prayer?.manual && "✎"}
								<input
									key={String(prayer?.maghrib)}
									aria-label={"Maghrib " + date}
									type="time"
									required
									className="rounded border bg-background p-2"
									defaultValue={
										prayer
											? new Date(prayer.maghrib.getTime() + 28800000)
													.toISOString()
													.slice(11, 16)
											: ""
									}
									name="time"
								/>
								<Button
									disabled={pending}
									size="sm"
									variant="outline"
									name="action"
									value="correct"
								>
									Betulkan
								</Button>
							</form>
						);
					})}
				</details>
				{children}
			</TabsContent>
			<TabsContent value="vote" className="space-y-4">
				<form action={submit}>
					{s.frozenAt ? (
						"Keputusan akhir"
					) : (
						<Button
							disabled={pending}
							name="action"
							value={s.paused ? "resume" : "pause"}
						>
							{s.paused ? "Sambung undian" : "Jeda undian"}
						</Button>
					)}
				</form>
				<details>
					<summary>
						Semakan kelayakan · {rows.length} layak, {excluded.length} tidak
						aktif, belum diluluskan atau tiada QR
					</summary>
					{excluded.map((r, i) => (
						<p key={i}>
							{r.name} ·{" "}
							{!r.is_active
								? "Tidak aktif"
								: r.status === "approved"
									? "Tiada QR"
									: r.status}
						</p>
					))}
				</details>
				<details>
					<summary>
						Aktiviti luar biasa · {bursts.length} lonjakan ≥30 tindakan seminit
						dari rangkaian sama
					</summary>
					{bursts.map((r, i) => (
						<p key={i}>
							{r.at} · {r.n}
						</p>
					))}
				</details>
				<select
					aria-label="Negeri"
					className="rounded border bg-background p-2"
					onChange={(e) => filter(e.target.value)}
				>
					<option value="">Seluruh negara</option>
					{[...new Set(rows.map((m) => m.state))].map((s) => (
						<option key={s}>{s}</option>
					))}
				</select>
				{rows
					.filter((m) => !state || m.state === state)
					.map((m, i) => (
						<p key={m.id}>
							#{i + 1} {m.name} · {m.state} · {m.votes} undian
						</p>
					))}
			</TabsContent>
			<TabsContent value="stats" className="space-y-3">
				<h2 className="font-semibold">
					Penyertaan harian · undian yang masih dikira
				</h2>
				{trends.map((t) => (
					<p key={t.day}>
						{t.day} · {t.voters} pengundi · {t.votes} undian
					</p>
				))}
				{channels.map((c) => (
					<p key={c.platform}>
						{c.platform} · {c.shares} perkongsian · {c.visits} pelawat
					</p>
				))}
				<select
					aria-label="Susun mengikut"
					className="rounded border bg-background p-2"
					onChange={(e) => order(e.target.value)}
				>
					<option value="shares">Perkongsian terbanyak</option>
					<option value="visits">Pelawat terbanyak</option>
					<option value="conversions">Undian rujukan terbanyak</option>
				</select>
				{ranked
					.filter((m) => m.shares || m.visits || m.conversions)
					.map((m) => (
						<p key={m.id}>
							{m.name} · {m.shares} perkongsian · {m.visits} pelawat ·{" "}
							{m.conversions} undian rujukan dalam 24 jam
						</p>
					))}
			</TabsContent>
		</Tabs>
	);
}
