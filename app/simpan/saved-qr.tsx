"use client";
import { Download, QrCode } from "lucide-react";
import Image from "next/image";
import { useEffect, useState, useRef } from "react";
import { toast } from "sonner";
import { RecordCalendar } from "@/app/rekod/record-panel";
import QrCodeDisplay from "@/components/institution/qr-code-display";
import { ActionPanel } from "@/components/shared/action-panel";
import { Button } from "@/components/ui/button";
import { downloadCanvas, renderQrCanvas } from "@/lib/qr-image";
import type { PublicInstitution } from "@/lib/queries/public-institution";
import { capitalizeWords } from "@/lib/utils";

type SavedQrData = Pick<
	PublicInstitution,
	| "id"
	| "name"
	| "slug"
	| "city"
	| "state"
	| "qrImage"
	| "qrContent"
	| "supportedPayment"
	| "category"
>;

function Preview({ id }: { id: number }) {
	const [data, setData] = useState<SavedQrData>();
	const [failed, setFailed] = useState(false);
	const [attempt, retry] = useState(0);
	const [busy, setBusy] = useState(false);
	const qr = useRef<HTMLElement>(null);
	useEffect(() => {
		const controller = new AbortController();
		async function load() {
			try {
				const response = await fetch("/api/institutions/qr?id=" + id, {
					cache: "no-store",
					signal: controller.signal,
				});
				if (!response.ok) throw new Error();
				const row: SavedQrData = await response.json();
				if (row.id !== id || !(row.qrContent || row.qrImage)) throw new Error();
				if (!controller.signal.aborted) setData(row);
			} catch {
				if (!controller.signal.aborted) setFailed(true);
			}
		}
		const start = window.setTimeout(load, 0);
		return () => {
			window.clearTimeout(start);
			controller.abort();
		};
	}, [id, attempt]);
	if (failed)
		return (
			<div className="space-y-3 text-center">
				<p role="alert">QR tidak tersedia.</p>
				<Button
					variant="outline"
					onClick={() => {
						setData(undefined);
						setFailed(false);
						retry(attempt + 1);
					}}
				>
					Cuba lagi
				</Button>
			</div>
		);
	if (!data) return <output className="text-sm">Memuatkan QR…</output>;
	const { qrContent, qrImage, slug, category, city, state } = data;
	const name = capitalizeWords(data.name);
	const supportedPayment = data.supportedPayment ?? undefined;
	async function download() {
		setBusy(true);
		try {
			const canvas = await renderQrCanvas({
				name,
				supportedPayment,
				qrImage: qrImage ?? undefined,
				svg: qr.current?.querySelector("svg"),
			});
			downloadCanvas(canvas, "sedekahje-" + slug + ".png");
		} catch {
			toast.error("Gagal memuat turun QR.");
		} finally {
			setBusy(false);
		}
	}
	return (
		<div className="space-y-4 text-center">
			<div>
				<h3 className="font-bold [overflow-wrap:anywhere]">{name}</h3>
				<p className="text-sm text-muted-foreground">
					{[city, state].filter(Boolean).join(", ")}
				</p>
			</div>
			<figure
				ref={qr}
				className="mx-auto w-full max-w-[min(260px,36dvh)]"

				aria-label={"Kod QR " + name}
			>
				{qrContent ? (
					<QrCodeDisplay
						decorative
						fluid
						qrContent={qrContent}
						supportedPayment={supportedPayment}
					/>
				) : (
					qrImage && (
						<Image
							unoptimized
							src={qrImage}
							width={300}
							height={300}
							alt={name}
							onError={() => setFailed(true)}
						/>
					)
				)}
			</figure>
			<div className="grid grid-cols-2 gap-2">
				<Button
					className="gap-1 px-1"
					variant="outline"
					disabled={busy}
					onClick={download}
				>
					<Download className="size-4" />
					Muat turun
				</Button>
				<Button variant="outline" asChild>
					<a href={`/${category}/${encodeURIComponent(slug)}?from=simpan`}>
						Butiran
					</a>
				</Button>
			</div>
			<RecordCalendar compact />
		</div>
	);
}

export function SavedQr({
	id,
	label,
	className,
}: {
	id: number;
	label: string;
	className: string;
}) {
	return (
		<ActionPanel
			title="Kod QR"
			trigger={
				<Button
					data-saved-action=""
					size="lg"
					className={className}
					aria-label={label}
				>
					<QrCode className="size-5" aria-hidden />
					Lihat QR
				</Button>
			}
		>
			<Preview key={id} id={id} />
		</ActionPanel>
	);
}
