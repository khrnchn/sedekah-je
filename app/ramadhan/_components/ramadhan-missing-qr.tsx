"use client";

import { ChevronRight, MapPin } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { questPath } from "@/app/quest/_lib/url-state";
import { cn } from "@/lib/utils";
import {
	isInsideSelangorBounds,
	type MissingQrMosque,
	selectNearestMissingMosques,
} from "../_lib/missing-qr";

const STATUS_LABEL: Record<MissingQrMosque["status"], string> = {
	missing: "Belum ada QR",
	in_review: "Sedang disemak",
	has_qr: "Sudah ada QR",
};

type RamadhanMissingQrProps = {
	mosques: MissingQrMosque[];
	className?: string;
};

/**
 * Shows the nearest Quest mosques that still need a QR, but only when the
 * browser has already been granted location access. It never asks for
 * permission, and renders nothing outside Selangor or without coordinates.
 */
export function RamadhanMissingQr({
	mosques,
	className,
}: RamadhanMissingQrProps) {
	const [nearest, setNearest] = useState<MissingQrMosque[]>([]);

	useEffect(() => {
		if (mosques.length === 0) return;

		let cancelled = false;

		const resolvePosition = async (latitude: number, longitude: number) => {
			if (!isInsideSelangorBounds(latitude, longitude)) return;

			// The district polygons exclude Kuala Lumpur and Putrajaya, which sit
			// inside the broader Selangor bounding box.
			const { districtAt } = await import("@/lib/features/quest/districts");
			if (!districtAt(latitude, longitude)) return;
			if (cancelled) return;

			const picked = selectNearestMissingMosques(
				mosques,
				[latitude, longitude],
				3,
			);
			if (!cancelled && picked.length > 0) setNearest(picked);
		};

		const locate = async () => {
			if (!("permissions" in navigator) || !("geolocation" in navigator)) {
				return;
			}

			try {
				const permission = await navigator.permissions.query({
					name: "geolocation",
				});
				if (permission.state !== "granted" || cancelled) return;
			} catch {
				// Permissions API unavailable for geolocation; stay hidden.
				return;
			}

			navigator.geolocation.getCurrentPosition(
				(position) => {
					void resolvePosition(
						position.coords.latitude,
						position.coords.longitude,
					);
				},
				() => {},
				{ enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 },
			);
		};

		void locate();

		return () => {
			cancelled = true;
		};
	}, [mosques]);

	if (nearest.length === 0) return null;

	return (
		<section
			aria-labelledby="ramadhan-missing-qr-title"
			className={cn(
				"rounded-xl border border-border bg-card p-4 sm:p-5",
				className,
			)}
		>
			<div className="flex items-start justify-between gap-4">
				<div className="min-w-0">
					<h2
						id="ramadhan-missing-qr-title"
						className="text-sm font-bold text-foreground"
					>
						Masjid berdekatan belum ada QR
					</h2>
					<p className="mt-1.5 max-w-[52ch] text-sm leading-relaxed text-muted-foreground">
						Anda berada di Selangor. Bantu lengkapkan kod QR untuk masjid
						berhampiran.
					</p>
				</div>
				<Link
					href="/quest"
					className="group inline-flex shrink-0 items-center gap-0.5 rounded-md text-xs font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
				>
					Lihat Quest
					<ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" />
				</Link>
			</div>

			<ul className="mt-4 flex flex-col gap-0.5 border-t border-border/60 pt-2">
				{nearest.map((mosque) => (
					<li key={mosque.id}>
						<Link
							href={questPath(mosque.districtSlug, "board", mosque.id)}
							className="group -mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						>
							<span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
								<MapPin className="size-4" aria-hidden />
							</span>
							<span className="min-w-0 flex-1">
								<span className="block truncate text-sm font-semibold text-foreground">
									{mosque.name}
								</span>
								<span className="mt-0.5 block truncate text-xs text-muted-foreground">
									{mosque.district} · {STATUS_LABEL[mosque.status]}
								</span>
							</span>
							<ChevronRight
								className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
								aria-hidden
							/>
						</Link>
					</li>
				))}
			</ul>
		</section>
	);
}
