import { useCallback, useRef, useState } from "react";
import type { GeoFilter } from "@/lib/directory-geo";

export function useDirectoryLocation() {
	const [isMapVisible, setIsMapVisible] = useState(false);
	const [geo, setGeo] = useState<GeoFilter | null>(null);
	const [isLocating, setIsLocating] = useState(false);
	const [locationError, setLocationError] = useState<string | null>(null);
	const request = useRef(0);
	const [visibleCount, setVisibleCount] = useState(50);

	const resetPage = useCallback(() => {
		request.current++;
		setIsLocating(false);
		setLocationError(null);
		setVisibleCount(50);
	}, []);

	function applyGeo(next: GeoFilter | null) {
		resetPage();
		setGeo(next);
	}

	function locate() {
		resetPage();
		if (!navigator.geolocation) {
			setLocationError(
				"Lokasi tidak disokong oleh pelayar ini. Cuba cari kawasan pada peta.",
			);
			return;
		}
		const id = request.current;
		setIsLocating(true);
		navigator.geolocation.getCurrentPosition(
			({ coords }) => {
				if (id !== request.current) return;
				applyGeo({
					kind: "nearby",
					center: [coords.latitude, coords.longitude],
					radius: 5,
				});
				setIsMapVisible(true);
			},
			(err) => {
				if (id !== request.current) return;
				setIsLocating(false);
				setLocationError(
					err.code === 1
						? "Kebenaran lokasi ditolak. Aktifkan lokasi dalam tetapan pelayar atau cari kawasan pada peta."
						: err.code === 3
							? "Permintaan lokasi tamat masa. Cuba lagi."
							: "Lokasi tidak tersedia buat masa ini. Cuba lagi.",
				);
			},
			{ timeout: 8000, maximumAge: 300000 },
		);
	}

	function toggleMap() {
		request.current++;
		setIsLocating(false);
		setIsMapVisible((v) => !v);
	}
	return {
		geo,
		applyGeo,
		resetPage,
		isLocating,
		locationError,
		locate,
		toggleMap,
		isMapVisible,
		visibleCount,
		showMore: () => setVisibleCount((n) => n + 50),
	};
}
