import L from "leaflet";
import { Scan, Search } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
	Circle,
	CircleMarker,
	Marker,
	Popup,
	useMap,
	useMapEvents,
} from "react-leaflet";
import type { Institution } from "@/app/types/institutions";
import { region, type GeoFilter } from "@/lib/directory-geo";
import {
	institutionCategoryMeta,
	type CanonicalInstitutionCategory,
} from "@/lib/institution-categories";
import { clusterMapPoints } from "@/lib/map-clusters";
import { capitalizeWords } from "@/lib/utils";

type Place = Institution & { category: CanonicalInstitutionCategory };
export type DirectoryProps = {
	filteredInstitutions: (Place & { coords: [number, number] })[];
	allLocations: { coords: [number, number] }[];
	geo: GeoFilter | null;
	onGeoChange: (filter: GeoFilter | null) => void;
	onPreview: (place: Place) => void;
};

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
	filteredInstitutions: locations,
	allLocations,
	geo,
	onGeoChange,
	onPreview,
}: DirectoryProps) {
	const map = useMap();
	const [view, setView] = useState(() => ({
		zoom: map.getZoom(),
		bounds: map.getBounds(),
	}));
	const [popupOpen, setPopupOpen] = useState(false);
	const [moved, setMoved] = useState(false);
	const framing = useRef(false);
	const initial = useRef(true);
	useMapEvents({
		popupopen: () => setPopupOpen(true),
		popupclose: () => setPopupOpen(false),
		moveend: () => {
			setView({ zoom: map.getZoom(), bounds: map.getBounds() });
			if (framing.current) setMoved(false);
		},
		dragend: () => setMoved(true),
		zoomend: () => {
			if (!framing.current) setMoved(true);
		},
		keydown: (e) => {
			if (e.originalEvent.key.startsWith("Arrow")) setMoved(true);
		},
	});
	const nearby = geo?.kind === "nearby" ? geo : null;
	const overview = geo ? null : locations;
	const frameResults = useCallback(() => {
		const area = geo?.kind === "area" ? geo : region;
		const bounds = nearby
			? L.latLng(...nearby.center).toBounds(nearby.radius * 2000)
			: overview?.length
				? L.latLngBounds(overview.map((p) => p.coords))
				: L.latLngBounds([area.south, area.west], [area.north, area.east]);
		framing.current = true;
		map.closePopup();
		map.fitBounds(bounds, {
			padding: nearby ? [30, 30] : geo ? [0, 0] : padding,
			maxZoom: geo ? 18 : 15,
			animate: false,
		});
		framing.current = false;
	}, [map, geo, nearby, overview]);
	useEffect(() => {
		// A submitted viewport is already in place. Restore it only after reopening the map.
		if (geo?.kind !== "area" || initial.current) frameResults();
		initial.current = false;
	}, [geo, frameResults]);

	function searchArea() {
		map.closePopup();
		const bounds = map.getBounds();
		setMoved(false);
		onGeoChange({
			kind: "area",
			south: bounds.getSouth(),
			north: bounds.getNorth(),
			east: bounds.getEast(),
			west: bounds.getWest(),
		});
	}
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
				onClick={() => {
					if (geo) onGeoChange(null);
					else frameResults();
				}}
			>
				<Scan size={18} />
			</button>
			{nearby && (
				<>
					<Circle
						center={nearby.center}
						radius={nearby.radius * 1000}
						interactive={false}
						pathOptions={{
							color: "oklch(var(--primary))",
							weight: 2,
							fillOpacity: 0.1,
							dashArray: "6 5",
						}}
					/>
					<CircleMarker
						center={nearby.center}
						radius={7}
						interactive={false}
						pathOptions={{
							color: "white",
							weight: 3,
							fillColor: "#2563eb",
							fillOpacity: 1,
						}}
					/>
				</>
			)}
			{moved && !popupOpen && (
				<button
					type="button"
					onClick={searchArea}
					aria-label="Cari di kawasan ini"
					aria-describedby="area-count"
					className="absolute left-1/2 top-3 z-[501] flex h-10 -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full border border-border bg-card px-3 text-xs font-semibold text-primary shadow-md hover:bg-accent sm:text-sm"
				>
					<Search className="max-[360px]:hidden" size={15} />
					Cari di kawasan ini{" "}
					<span
						id="area-count"
						className="rounded-full bg-primary px-2 py-0.5 text-xs tabular-nums text-primary-foreground"
					>
						{allLocations
							.filter((p) => view.bounds.contains(p.coords))
							.length.toLocaleString("en-MY")}
					</span>
				</button>
			)}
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
