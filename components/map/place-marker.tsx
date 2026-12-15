import L from "leaflet";
import { Navigation, QrCode } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Marker, Popup, useMap } from "react-leaflet";
import { Button } from "@/components/ui/button";
import {
	institutionCategoryMeta,
	type CanonicalInstitutionCategory,
} from "@/lib/institution-categories";
import { capitalizeWords } from "@/lib/utils";

export type MapPlace = {
	name: string;
	city: string;
	category: CanonicalInstitutionCategory;
};

export function placeIcon(
	category: CanonicalInstitutionCategory,
	count: number,
) {
	const size = count === 1 ? 32 : count < 10 ? 34 : count < 100 ? 40 : 46;
	return L.divIcon({
		className: "directory-pin",
		iconSize: [size, size],
		html:
			count === 1
				? `<span data-cat="${category}"></span>`
				: `<strong>${count.toLocaleString("en-MY")}</strong>`,
	});
}

export function PlaceMarker<T extends MapPlace>({
	points,
	coords,
	onPreview,
}: {
	points: T[];
	coords: [number, number];
	onPreview?: (place: T) => void;
}) {
	const map = useMap();
	const marker = useRef<L.Marker>(null);
	const timer = useRef<number | undefined>(undefined);
	const [mode, setMode] = useState<"hover" | "pinned" | "keyboard" | null>(
		null,
	);
	const [lat, lng] = coords;
	const position = useMemo(() => L.latLng(lat, lng), [lat, lng]);
	const category = points[0].category;
	const count = points.length;
	const icon = useMemo(() => placeIcon(category, count), [category, count]);
	const label =
		count === 1 ? capitalizeWords(points[0].name) : `${count} institusi`;
	function cancel() {
		window.clearTimeout(timer.current);
	}
	useEffect(() => cancel, []);
	function leave() {
		cancel();
		if (mode === "hover")
			timer.current = window.setTimeout(() => setMode(null), 300);
	}
	return (
		<>
			<Marker
				ref={marker}
				position={position}
				icon={icon}
				eventHandlers={{
					add: (e) => e.target.getElement()?.setAttribute("aria-label", label),
					// Keep Leaflet's map-level preclick from closing this pin's open preview.
					preclick: (event) => {
						if (mode) L.DomEvent.stopPropagation(event);
					},
					mouseover: () => {
						cancel();
						if (!mode && window.matchMedia("(hover: hover)").matches) {
							timer.current = window.setTimeout(() => setMode("hover"), 150);
						}
					},
					mouseout: leave,
					click: () => {
						cancel();
						setMode("pinned");
					},
					keydown: (e) => {
						if (["Enter", " "].includes(e.originalEvent.key)) {
							L.DomEvent.stop(e.originalEvent);
							cancel();
							setMode("keyboard");
						}
					},
				}}
			/>
			{mode && (
				<Popup
					position={position}
					offset={[0, -4]}
					minWidth={120}
					maxWidth={Math.min(240, map.getSize().x - 126)}
					autoPanPadding={[48, 20]}
					className="directory-popup"
					eventHandlers={{
						remove: () => {
							cancel();
							setMode(null);
						},
					}}
				>
					<PopupBody
						keyboard={mode === "keyboard"}
						onEnter={cancel}
						onLeave={leave}
						onEscape={() => {
							setMode(null);
							marker.current?.getElement()?.focus({ preventScroll: true });
						}}
					>
						{points.map((place, index) => (
							<div
								key={index}
								data-cat={place.category}
								className="space-y-2 py-3 first:pt-0 last:pb-0"
							>
								<div className="flex flex-wrap items-center gap-x-2 gap-y-1 pr-6 text-xs">
									<span className="rounded-md bg-[var(--cat-surface)] px-2 py-1 font-semibold text-[color:var(--cat-text)]">
										{institutionCategoryMeta[place.category].label}
									</span>
									<span className="text-muted-foreground">
										{capitalizeWords(place.city)}
									</span>
								</div>
								<div className="text-[15px] font-semibold leading-snug">
									{capitalizeWords(place.name)}
								</div>
								{onPreview ? (
									<Button
										size="sm"
										className="w-full gap-2 rounded-lg"
										onClick={() => onPreview(place)}
									>
										<QrCode size={16} />
										Lihat QR
									</Button>
								) : (
									<Button asChild size="sm" className="w-full gap-2 rounded-lg">
										<a
											href={`https://www.google.com/maps/search/?api=1&query=${coords.join(",")}`}
											target="_blank"
											rel="noopener noreferrer"
										>
											<Navigation size={16} />
											Google Maps
										</a>
									</Button>
								)}
							</div>
						))}
					</PopupBody>
				</Popup>
			)}
		</>
	);
}

function PopupBody({
	keyboard,
	onEnter,
	onLeave,
	onEscape,
	children,
}: {
	keyboard: boolean;
	onEnter: () => void;
	onLeave: () => void;
	onEscape: () => void;
	children: ReactNode;
}) {
	const body = useRef<HTMLDivElement>(null);
	useEffect(() => {
		const popup = body.current?.closest<HTMLElement>(".leaflet-popup");
		if (!popup) return;
		popup
			.querySelector(".leaflet-popup-close-button")
			?.setAttribute("aria-label", "Tutup");
		function handleKey(event: KeyboardEvent) {
			if (event.key === "Escape") {
				event.stopPropagation();
				onEscape();
			}
		}
		popup.addEventListener("keydown", handleKey);
		popup.addEventListener("mouseenter", onEnter);
		popup.addEventListener("mouseleave", onLeave);
		return () => {
			popup.removeEventListener("keydown", handleKey);
			popup.removeEventListener("mouseenter", onEnter);
			popup.removeEventListener("mouseleave", onLeave);
		};
	}, [onEnter, onLeave, onEscape]);
	useEffect(() => {
		if (keyboard)
			body.current
				?.querySelector<HTMLElement>("button,a")
				?.focus({ preventScroll: true });
	}, [keyboard]);
	return (
		<div
			ref={body}
			className="max-h-40 divide-y divide-border overflow-y-auto overscroll-contain p-1 [overflow-wrap:anywhere]"
		>
			{children}
		</div>
	);
}
