import L from "leaflet";
import { Scan } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Marker, Popup, useMap, useMapEvents } from "react-leaflet";
import type { Institution } from "@/app/types/institutions";
import {
	institutionCategoryMeta,
	type CanonicalInstitutionCategory,
} from "@/lib/institution-categories";
import { clusterMapPoints } from "@/lib/map-clusters";
import { capitalizeWords } from "@/lib/utils";

type Place = Institution & { category: CanonicalInstitutionCategory };
export type DirectoryProps = {
	filteredInstitutions: Place[];
	onPreview: (place: Place) => void;
};

// Guard against placeholder coordinates and geocoding results outside Malaysia.
const region = L.latLngBounds([0.5, 99], [7.6, 120]);
const padding: L.PointTuple = [54, 40];

function iconFor(points: Place[]) {
	const size =
		points.length === 1
			? 32
			: points.length < 10
				? 34
				: points.length < 100
					? 40
					: 46;
	return L.divIcon({
		className: "directory-pin",
		iconSize: [size, size],
		html:
			points.length === 1
				? `<span data-cat="${points[0].category}"></span>`
				: `<strong>${points.length.toLocaleString("en-MY")}</strong>`,
	});
}

export function DirectoryMarkers({
	filteredInstitutions,
	onPreview,
}: DirectoryProps) {
	const map = useMap();
	const [view, setView] = useState(() => ({
		zoom: map.getZoom(),
		bounds: map.getBounds(),
	}));
	useMapEvents({
		moveend: () => setView({ zoom: map.getZoom(), bounds: map.getBounds() }),
	});
	const locations = useMemo(
		() =>
			filteredInstitutions.flatMap((place) =>
				place.coords && region.contains(place.coords)
					? [{ ...place, coords: place.coords }]
					: [],
			),
		[filteredInstitutions],
	);
	const fit = useCallback(() => {
		map.closePopup();
		map.fitBounds(
			locations.length
				? L.latLngBounds(locations.map((p) => p.coords))
				: region,
			{ padding, maxZoom: 15, animate: false },
		);
	}, [map, locations]);
	useEffect(fit, [fit]);

	const groups = useMemo(() => {
		const visible = view.bounds.pad(0.35);
		return clusterMapPoints(
			locations.filter((p) => visible.contains(p.coords)),
			(coords) => map.project(coords, view.zoom),
			view.zoom >= 15 ? 32 : 54,
			view.zoom >= 15 ? 34 : 48,
		);
	}, [locations, map, view]);

	function preview(place: Place) {
		map
			.getContainer()
			.querySelector<HTMLElement>(".leaflet-fullscreen-on")
			?.click();
		onPreview(place);
	}

	return (
		<>
			<button
				type="button"
				aria-label="Papar semua lokasi"
				title="Papar semua lokasi"
				className="absolute bottom-6 left-3 z-[500] grid size-9 place-items-center rounded-lg border border-border bg-card text-foreground shadow-sm hover:bg-accent"
				onClick={fit}
			>
				<Scan size={18} />
			</button>
			{groups.map(({ points, coords }) => {
				const first = points[0];
				const bounds = L.latLngBounds(points.map((p) => p.coords));
				const expand =
					points.length > 1 &&
					view.zoom < 18 &&
					!bounds.getNorthEast().equals(bounds.getSouthWest());
				const title =
					points.length === 1
						? capitalizeWords(first.name)
						: `${points.length} institusi`;
				function activate(marker: L.Marker) {
					if (expand) {
						map.setView(
							bounds.getCenter(),
							Math.min(
								18,
								Math.max(
									view.zoom + 1,
									map.getBoundsZoom(
										bounds,
										false,
										L.point(...padding).multiplyBy(2),
									),
								),
							),
						);
					} else {
						marker.openPopup();
						requestAnimationFrame(() =>
							marker
								.getPopup()
								?.getElement()
								?.querySelector("button")
								?.focus({ preventScroll: true }),
						);
					}
				}
				return (
					<Marker
						key={`${first.id}-${points.length}`}
						position={coords}
						title={title}
						icon={iconFor(points)}
						eventHandlers={{
							click: (e) => {
								if (expand) activate(e.target);
							},
							keydown: (e) => {
								if (["Enter", " "].includes(e.originalEvent.key)) {
									L.DomEvent.stop(e.originalEvent);
									activate(e.target);
								}
							},
						}}
					>
						{!expand && (
							<Popup
								maxWidth={Math.min(210, map.getSize().x - 132)}
								minWidth={148}
								autoPanPadding={[48, 24]}
								className="directory-popup"
							>
								<div className="max-h-40 space-y-3 overflow-y-auto overscroll-contain pr-1">
									{points.map((place) => (
										<div key={place.id} data-cat={place.category}>
											<span className="text-xs font-semibold text-[color:var(--cat-text)]">
												{institutionCategoryMeta[place.category].label} ·{" "}
												{capitalizeWords(place.city)}
											</span>
											<div className="mb-2 text-sm font-semibold leading-snug [overflow-wrap:anywhere]">
												{capitalizeWords(place.name)}
											</div>
											<button
												type="button"
												className="w-full rounded-lg bg-primary px-3 py-2 font-semibold text-primary-foreground hover:opacity-90"
												onClick={() => preview(place)}
											>
												Lihat QR
											</button>
										</div>
									))}
								</div>
							</Popup>
						)}
					</Marker>
				);
			})}
		</>
	);
}
