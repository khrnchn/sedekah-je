"use client";

import { Download, Lightbulb, ListChecks } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActionPanel } from "@/components/shared/action-panel";
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { useSavedInstitutions } from "@/hooks/use-saved-institutions";
import type { SavedInstitution } from "@/lib/features/saved-institutions/store";
import {
	canSaveImages,
	downloadImages,
	qrFile,
	shareImages,
	supportsImageSharing,
} from "@/lib/qr-export";
import { capitalizeWords } from "@/lib/utils";
import { currentQr, type SavedQrData } from "./current-qr";

type Choice = SavedInstitution & { id: number };
type Result = { file: File; name: string; place: string } | "error" | "loading";

export function QrSelection() {
	const saved = useSavedInstitutions();
	const choices = Array.from(
		new Map(
			saved
				.filter((item): item is Choice => item.id !== undefined)
				.map((item) => [item.id, item]),
		).values(),
	);
	if (choices.length < 2) return null;
	return (
		<ActionPanel
			title="Pilih QR"
			trigger={
				<Button variant="outline" className="gap-2">
					<ListChecks className="size-4" aria-hidden />
					Pilih QR
				</Button>
			}
		>
			<Selection
				key={choices.map((item) => item.id).join(",")}
				choices={choices}
			/>
		</ActionPanel>
	);
}

function Selection({ choices }: { choices: Choice[] }) {
	const [selected, setSelected] = useState<Record<number, Result>>({});
	const [busy, setBusy] = useState(false);
	const [failed, setFailed] = useState(false);
	const [download, setDownload] = useState(false);
	const update = useCallback((id: number, result?: Result) => {
		setSelected((prev) => {
			const copy = { ...prev };
			if (result === undefined) delete copy[id];
			else copy[id] = result;
			return copy;
		});
		setFailed(false);
		setDownload(false);
	}, []);
	const results = choices.map(({ id }) => selected[id]).filter(Boolean);
	const files = results.flatMap((r) => (typeof r === "object" ? [r.file] : []));
	const ready = files.length > 0 && files.length === results.length;
	const share = ready && !download && canSaveImages(files);
	async function save() {
		if (!ready) return;
		setBusy(true);
		try {
			if (share) {
				if (!(await shareImages(files))) {
					setDownload(true);
					setFailed(true);
				}
			} else await downloadImages(files);
		} catch {
			setFailed(true);
		} finally {
			setBusy(false);
		}
	}

	return (
		<div className="space-y-3">
			<div
				className="max-h-[48dvh] divide-y overflow-y-auto rounded-xl border"
				data-vaul-no-drag=""
			>
				{choices.map((item) => {
					const result = selected[item.id];
					const done = typeof result === "object";
					return (
						<label
							key={item.id}
							className="flex cursor-pointer items-center gap-3 px-3 py-3 focus-within:ring-2 focus-within:ring-inset focus-within:ring-ring hover:bg-muted"
						>
							<input
								type="checkbox"
								className="size-5 shrink-0 accent-primary"
								disabled={busy}
								checked={!!result}
								onChange={(e) =>
									update(item.id, e.target.checked ? "loading" : undefined)
								}
							/>
							<span className="min-w-0 text-sm [overflow-wrap:anywhere]">
								<span className="block font-semibold">
									{done ? result.name : capitalizeWords(item.name)}
								</span>
								<span className="text-muted-foreground">
									{done
										? result.place
										: [item.city, item.state].filter(Boolean).join(", ")}
								</span>
								{result === "error" && (
									<span className="block text-destructive" role="alert">
										QR tidak tersedia. Buang tanda untuk teruskan.
									</span>
								)}
							</span>
							{result === "loading" && <Prepare id={item.id} update={update} />}
						</label>
					);
				})}
			</div>
			{failed && (
				<p role="alert" className="text-sm text-destructive">
					{download
						? "Perkongsian gagal. Cuba muat turun."
						: "Muat turun gagal. Cuba lagi."}
				</p>
			)}
			{ready && !share && files.length > 1 && supportsImageSharing() && (
				<p className="text-sm text-muted-foreground">
					Untuk simpan ke galeri, pilih satu QR dahulu.
				</p>
			)}
			<Button className="h-11 w-full" disabled={busy || !ready} onClick={save}>
				{busy || results.includes("loading")
					? "Menyediakan imej…"
					: !ready
						? "Pilih QR"
						: share
							? "Simpan " + files.length + " imej"
							: files.length === 1
								? "Muat turun PNG"
								: "Muat turun " + files.length + " imej (ZIP)"}
			</Button>
			<Accordion type="single" collapsible>
				<AccordionItem
					value="iphone"
					className="rounded-xl border bg-muted/40"
					onAnimationEnd={(event) => {
						if (event.currentTarget.dataset.state === "open") {
							event.currentTarget.scrollIntoView({ block: "nearest" });
						}
					}}
				>
					<AccordionTrigger className="min-h-12 gap-2 rounded-xl px-3 py-3 text-left text-sm font-semibold hover:bg-muted hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
						<span className="flex items-center gap-2">
							<Lightbulb aria-hidden className="size-5 shrink-0 text-primary" />
							Cara simpan QR ke album iPhone
						</span>
					</AccordionTrigger>
					<AccordionContent className="space-y-3 px-3 pb-3 pt-1">
						<ol className="list-decimal space-y-2 pl-5 text-muted-foreground marker:font-semibold">
							<li>
								Cipta album{" "}
								<strong className="text-foreground">SedekahJe</strong> dalam
								Photos.
							</li>
							<li>
								Muat turun automasi, buka dalam Shortcuts dan pilih album tadi.
							</li>
							<li>
								Tekan <strong className="text-foreground">Simpan</strong> di
								sini, kemudian pilih{" "}
								<strong className="text-foreground">Simpan ke SedekahJe</strong>
								.
							</li>
						</ol>
						<Button asChild variant="outline" className="h-11 w-full gap-2">
							<a href="/Simpan-SedekahJe.shortcut" download>
								<Download className="size-4" aria-hidden />
								Muat turun automasi
							</a>
						</Button>
					</AccordionContent>
				</AccordionItem>
			</Accordion>
		</div>
	);
}

function Prepare({
	id,
	update,
}: {
	id: number;
	update: (id: number, result: Result) => void;
}) {
	const [data, setData] = useState<SavedQrData>();
	const ref = useRef<HTMLSpanElement>(null);
	useEffect(() => {
		const controller = new AbortController();
		const timer = setTimeout(() => {
			currentQr(id, controller.signal)
				.then(setData)
				.catch(() => {
					if (!controller.signal.aborted) update(id, "error");
				});
		}, 100);
		return () => {
			clearTimeout(timer);
			controller.abort();
		};
	}, [id, update]);
	useEffect(() => {
		if (!data) return;
		let active = true;
		const name = capitalizeWords(data.name);
		qrFile(
			{
				name,
				svg: ref.current?.querySelector("svg"),
				qrImage: data.qrImage ?? undefined,
				supportedPayment: data.supportedPayment ?? undefined,
			},
			data.slug,
		)
			.then((file) => {
				if (active)
					update(id, {
						file,
						name,
						place: [data.city, data.state].filter(Boolean).join(", "),
					});
			})
			.catch(() => {
				if (active) update(id, "error");
			});
		return () => {
			active = false;
		};
	}, [id, data, update]);
	return (
		<span hidden ref={ref}>
			{data?.qrContent && <QRCodeSVG value={data.qrContent} level="M" />}
		</span>
	);
}
