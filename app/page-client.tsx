"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { findNearest, getDistance } from "geolib";
import type { GeolibInputCoordinates } from "geolib/es/types";
import { debounce } from "lodash-es";
import { Info, LocateFixed, MapIcon, RotateCcw, Shuffle } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import {
	type ReactNode,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import type { Institution as OldInstitution } from "@/app/types/institutions";
import FilterState from "@/components/filter-state";
import { FullscreenQrDialog } from "@/components/institution/fullscreen-qr-dialog";
import { InstitutionQrPanel } from "@/components/institution/institution-qr-panel";
import QrCodeDisplay from "@/components/institution/qr-code-display";
import CollapsibleCustomMap from "@/components/map/custom-map";
import Search from "@/components/search";
import { ScrollToTopButton } from "@/components/shared/scroll-to-top-button";
import { Button } from "@/components/ui/button";
import {
	Drawer,
	DrawerContent,
	DrawerDescription,
	DrawerTitle,
} from "@/components/ui/drawer";
import { Skeleton } from "@/components/ui/skeleton";
import {
	type CanonicalInstitutionCategory,
	getInstitutionCategoryLabel,
	normalizeInstitutionCategory,
} from "@/lib/institution-categories";
import { categories } from "@/lib/institution-constants";
import type { PublicInstitution } from "@/lib/queries/institutions";
import { capitalizeWords, cn } from "@/lib/utils";

type SearchParams = {
	search?: string;
	category?: string;
	state?: string;
	page?: string;
};

type Props = {
	initialResult: InstitutionsApiResult;
	initialSearchParams: SearchParams;
	banner?: ReactNode;
};

const limit = 50;

/** If set in sessionStorage, automatic nearest lookup will not re-run after the user denies location. */
const GEO_SKIP_AUTO_SESSION_KEY = "sedekah-je-geo-skip-auto";

type NormalizedInstitution = Omit<OldInstitution, "category"> & {
	category: CanonicalInstitutionCategory;
};

type InstitutionsApiResult = {
	institutions: PublicInstitution[];
	pagination: {
		page: number;
		limit: number;
		total: number;
		hasMore: boolean;
		totalPages: number;
	};
	facets: {
		categoryCounts: Partial<Record<CanonicalInstitutionCategory, number>>;
	};
};

type InstitutionListRequest = {
	query: string;
	categories: CanonicalInstitutionCategory[];
	state: string;
	page: number;
};

export function PageClient({
	initialResult,
	initialSearchParams,
	banner,
}: Props) {
	/** Reset when any filter is applied so clearing filters can trigger auto-locate again. */
	const autoLocateEligibleRef = useRef(false);

	// Filters can commit the current draft before its debounce fires.
	const draftQuery = useRef(initialSearchParams.search ?? "");
	const [searchResetKey, setSearchResetKey] = useState(0);
	const [selectedCategories, setSelectedCategories] = useState<
		CanonicalInstitutionCategory[]
	>(
		initialSearchParams.category
			?.split(",")
			.filter(Boolean)
			.map((category) => normalizeInstitutionCategory(category)) || [],
	);
	const [selectedState, setSelectedState] = useState<string>(
		initialSearchParams.state || "",
	);

	const [committedQuery, setCommittedQuery] = useState<string>(
		initialSearchParams.search || "",
	);

	const [isLocating, setIsLocating] = useState(false);
	const [locationError, setLocationError] = useState<string | null>(null);
	const [closestInstitution, setClosestInstitution] = useState<
		(NormalizedInstitution & { distanceToCurrentUserInMeter: number }) | null
	>(null);

	const [isMapVisible, setIsMapVisible] = useState(false);
	const [selectedId, setSelectedId] = useState<number | null>(null);
	const [sheetInstitution, setSheetInstitution] =
		useState<NormalizedInstitution | null>(null);
	const [isSheetOpen, setIsSheetOpen] = useState(false);
	const [isQrFullscreenOpen, setIsQrFullscreenOpen] = useState(false);
	const fullscreenOpenerRef = useRef<HTMLButtonElement>(null);

	const adaptInstitutions = useCallback((items: PublicInstitution[]) => {
		return items.map((inst) => ({
			...inst,
			category: normalizeInstitutionCategory(inst.category),
			description: inst.description || undefined,
			supportedPayment: inst.supportedPayment || undefined,
			coords: inst.coords || undefined,
			qrImage: inst.qrImage || "",
		})) as NormalizedInstitution[];
	}, []);

	const updateURL = useCallback(
		(newQuery: string, newCategories: string[], newState: string) => {
			const params = new URLSearchParams();

			if (newQuery) params.set("search", newQuery);
			if (newCategories.length > 0)
				params.set("category", newCategories.join(","));
			if (newState) params.set("state", newState);

			const newURL = params.toString() ? `/?${params.toString()}` : "/";
			// Native pushState keeps the URL shareable without a server re-render; results are fetched client-side.
			window.history.pushState(null, "", newURL);
		},
		[],
	);

	const buildInstitutionsUrl = useCallback(
		({
			query: nextQuery,
			categories,
			state,
			page,
			mode,
		}: InstitutionListRequest & { mode?: "page" | "markers" }) => {
			const params = new URLSearchParams();
			if (nextQuery) params.set("search", nextQuery);
			if (categories.length > 0) params.set("category", categories.join(","));
			if (state) params.set("state", state);
			if (mode) params.set("mode", mode);
			params.set("page", String(page));
			params.set("limit", String(limit));
			return `/api/institutions?${params.toString()}`;
		},
		[],
	);

	const initialCategories = useMemo(
		() =>
			initialSearchParams.category
				?.split(",")
				.filter(Boolean)
				.map((category) => normalizeInstitutionCategory(category)) || [],
		[initialSearchParams.category],
	);
	const canUseInitialResult =
		committedQuery === (initialSearchParams.search ?? "") &&
		selectedState === (initialSearchParams.state ?? "") &&
		selectedCategories.length === initialCategories.length &&
		selectedCategories.every(
			(category, index) => category === initialCategories[index],
		);

	const infiniteQuery = useInfiniteQuery({
		queryKey: [
			"institutions",
			{
				query: committedQuery,
				categories: selectedCategories,
				state: selectedState,
			},
		],
		queryFn: async ({ pageParam }) => {
			const url = buildInstitutionsUrl({
				query: committedQuery,
				categories: selectedCategories,
				state: selectedState,
				page: pageParam as number,
			});
			const res = await fetch(url);
			if (!res.ok) throw new Error("Failed to fetch institutions");
			return res.json() as Promise<InstitutionsApiResult>;
		},
		initialPageParam: 1,
		getNextPageParam: (lastPage) =>
			lastPage.pagination.hasMore ? lastPage.pagination.page + 1 : undefined,
		initialData: canUseInitialResult
			? {
					pages: [initialResult],
					pageParams: [1],
				}
			: undefined,
	});

	const institutions =
		infiniteQuery.data?.pages.flatMap((p) => p.institutions) ?? [];
	const pagination =
		infiniteQuery.data?.pages.at(-1)?.pagination ?? initialResult.pagination;
	const categoryCounts =
		infiniteQuery.data?.pages[0]?.facets.categoryCounts ??
		initialResult.facets.categoryCounts;
	const isLoading = infiniteQuery.isLoading;
	const isLoadingMore = infiniteQuery.isFetchingNextPage;

	const markersQuery = useQuery({
		queryKey: [
			"institution-markers",
			{
				query: committedQuery,
				categories: selectedCategories,
				state: selectedState,
			},
		],
		queryFn: async () => {
			const url = buildInstitutionsUrl({
				query: committedQuery,
				categories: selectedCategories,
				state: selectedState,
				page: 1,
				mode: "markers",
			});
			const res = await fetch(url);
			if (!res.ok) throw new Error("Failed to fetch map institutions");
			return res.json() as Promise<PublicInstitution[]>;
		},
		enabled: false,
	});

	const mapInstitutions = useMemo(
		() => (markersQuery.data ? adaptInstitutions(markersQuery.data) : []),
		[markersQuery.data, adaptInstitutions],
	);
	const isMapLoading = markersQuery.isFetching;

	const adaptedInstitutions = useMemo(
		() => adaptInstitutions(institutions),
		[institutions, adaptInstitutions],
	);

	const debouncedSearch = useMemo(
		() =>
			debounce(
				(
					nextQuery: string,
					categories: CanonicalInstitutionCategory[],
					state: string,
				) => {
					updateURL(nextQuery, categories, state);
					setCommittedQuery(nextQuery);
					setClosestInstitution(null);
				},
				500,
			),
		[updateURL],
	);

	useEffect(() => {
		const syncFromURL = () => {
			if (window.location.pathname !== "/") return;
			const params = new URLSearchParams(window.location.search);
			const search = params.get("search") ?? "";
			debouncedSearch.cancel();
			draftQuery.current = search;
			setSearchResetKey((key) => key + 1);
			setCommittedQuery(search);
			setSelectedCategories(
				params
					.get("category")
					?.split(",")
					.filter(Boolean)
					.map((category) => normalizeInstitutionCategory(category)) ?? [],
			);
			setSelectedState(params.get("state") ?? "");
			setClosestInstitution(null);
		};
		window.addEventListener("popstate", syncFromURL);
		return () => window.removeEventListener("popstate", syncFromURL);
	}, [debouncedSearch]);

	const handleSearch = useCallback(
		(newQuery: string) => {
			draftQuery.current = newQuery;
			debouncedSearch(newQuery, selectedCategories, selectedState);
		},
		[debouncedSearch, selectedCategories, selectedState],
	);

	const handleStateChange = useCallback(
		(state: string) => {
			debouncedSearch.cancel();
			const query = draftQuery.current;
			setCommittedQuery(query);
			setSelectedState(state);
			updateURL(query, selectedCategories, state);
			setClosestInstitution(null);
		},
		[debouncedSearch, selectedCategories, updateURL],
	);

	const handleCategoryChange = useCallback(
		(categories: string[]) => {
			debouncedSearch.cancel();
			const query = draftQuery.current;
			setCommittedQuery(query);
			const normalizedCategories = categories.map((category) =>
				normalizeInstitutionCategory(category),
			);
			setSelectedCategories(normalizedCategories);
			updateURL(query, normalizedCategories, selectedState);
			setClosestInstitution(null);
		},
		[debouncedSearch, selectedState, updateURL],
	);

	const clearFilters = useCallback(() => {
		debouncedSearch.cancel();
		draftQuery.current = "";
		setSearchResetKey((key) => key + 1);
		setCommittedQuery("");
		setSelectedCategories([]);
		setSelectedState("");
		updateURL("", [], "");
		setClosestInstitution(null);
	}, [debouncedSearch, updateURL]);

	const observer = useRef<IntersectionObserver | null>(null);

	const lastPostElementRef = useCallback(
		(node: HTMLDivElement) => {
			if (isLoading || isLoadingMore || !pagination.hasMore) return;
			if (observer.current) observer.current.disconnect();

			observer.current = new IntersectionObserver((entries) => {
				if (entries[0].isIntersecting && infiniteQuery.hasNextPage) {
					void infiniteQuery.fetchNextPage();
				}
			});

			if (node) observer.current.observe(node);
		},
		[isLoading, isLoadingMore, infiniteQuery, pagination.hasMore],
	);

	const displayedInstitutions = adaptedInstitutions;
	const isFiltered = useMemo(
		() =>
			committedQuery !== "" ||
			selectedCategories.length > 0 ||
			selectedState !== "",
		[committedQuery, selectedCategories, selectedState],
	);
	const filteredInstitutionsContainsClosest = useMemo(
		() =>
			adaptedInstitutions.findIndex((i) => i.id === closestInstitution?.id) !==
			-1,
		[adaptedInstitutions, closestInstitution],
	);

	const filteredDisplayedInstitutions = useMemo(
		() =>
			displayedInstitutions.filter((i) =>
				filteredInstitutionsContainsClosest && closestInstitution
					? i.id !== closestInstitution.id
					: true,
			),
		[
			displayedInstitutions,
			filteredInstitutionsContainsClosest,
			closestInstitution,
		],
	);

	const resolveClosestInstitution = useCallback(
		async (coordinate: GeolibInputCoordinates) => {
			const result = await markersQuery.refetch();
			if (!result.data) {
				setLocationError("Data peta tidak dapat dimuatkan. Cuba sekali lagi.");
				return;
			}
			const filteredWithCoords = adaptInstitutions(result.data);
			const listOfCoords: (NormalizedInstitution & {
				latitude: number;
				longitude: number;
			})[] = [];

			for (const institution of filteredWithCoords) {
				if (
					institution.coords &&
					Array.isArray(institution.coords) &&
					institution.coords.length === 2
				) {
					listOfCoords.push({
						...institution,
						latitude: institution.coords[0],
						longitude: institution.coords[1],
					});
				}
			}

			if (listOfCoords.length === 0) {
				setLocationError("Tiada institusi dengan lokasi untuk tapisan ini.");
				return;
			}

			const closestCoordinate = findNearest(coordinate, listOfCoords);
			const distanceToCurrentUserInMeter = getDistance(
				coordinate,
				closestCoordinate,
			);

			setClosestInstitution({
				...closestCoordinate,
				distanceToCurrentUserInMeter,
			} as unknown as NormalizedInstitution & {
				distanceToCurrentUserInMeter: number;
			});
		},
		[markersQuery, adaptInstitutions],
	);

	const toggleMap = useCallback(() => {
		setIsMapVisible((current) => !current);
	}, []);

	const getLocation = useCallback(
		(opts?: { fromAuto?: boolean }) => {
			const fromAuto = opts?.fromAuto ?? false;

			if (!("geolocation" in navigator)) {
				setLocationError("Lokasi tidak disokong oleh pelayar ini.");
				return;
			}

			setIsLocating(true);
			setLocationError(null);

			navigator.geolocation.getCurrentPosition(
				(p) => {
					const coordinate = {
						latitude: p.coords.latitude,
						longitude: p.coords.longitude,
					};
					void resolveClosestInstitution(coordinate).finally(() => {
						setIsLocating(false);
					});
				},
				(err) => {
					setIsLocating(false);
					if (err.code === err.PERMISSION_DENIED && fromAuto) {
						try {
							sessionStorage.setItem(GEO_SKIP_AUTO_SESSION_KEY, "1");
						} catch {
							/* private / blocked storage */
						}
					}
					// The automatic lookup fails quietly; only a tap on the locate button reports errors.
					if (fromAuto) return;
					if (err.code === err.PERMISSION_DENIED) {
						setLocationError(
							"Kebenaran lokasi ditolak. Aktifkan lokasi dalam tetapan pelayar untuk cari institusi terdekat.",
						);
					} else if (err.code === err.POSITION_UNAVAILABLE) {
						setLocationError(
							"Lokasi tidak tersedia buat masa ini. Cuba sekali lagi.",
						);
					} else if (err.code === err.TIMEOUT) {
						setLocationError("Permintaan lokasi tamat masa. Cuba sekali lagi.");
					} else {
						setLocationError(
							"Lokasi tidak dapat diakses. Semak kebenaran lokasi.",
						);
					}
				},
				{ enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 },
			);
		},
		[resolveClosestInstitution],
	);

	useEffect(() => {
		if (typeof window === "undefined") return;
		if (!("geolocation" in navigator)) return;

		const noFilters =
			committedQuery === "" &&
			selectedCategories.length === 0 &&
			selectedState === "";

		if (!noFilters) {
			autoLocateEligibleRef.current = false;
			return;
		}

		try {
			if (sessionStorage.getItem(GEO_SKIP_AUTO_SESSION_KEY)) return;
		} catch {
			return;
		}

		if (autoLocateEligibleRef.current) return;
		autoLocateEligibleRef.current = true;

		// Never prompt on first paint: only auto-locate when the browser already
		// has permission. Tapping the locate button still asks when needed.
		let cancelled = false;
		const autoLocate = async () => {
			if (!("permissions" in navigator)) return;
			try {
				const permission = await navigator.permissions.query({
					name: "geolocation",
				});
				if (permission.state !== "granted" || cancelled) return;
			} catch {
				return;
			}
			getLocation({ fromAuto: true });
		};

		void autoLocate();

		return () => {
			cancelled = true;
		};
	}, [committedQuery, selectedCategories, selectedState, getLocation]);

	useEffect(() => {
		return () => debouncedSearch.cancel();
	}, [debouncedSearch]);

	useEffect(() => {
		if (!isMapVisible || markersQuery.isFetching || markersQuery.data) return;
		void markersQuery.refetch();
	}, [isMapVisible, markersQuery]);

	const paneInstitution =
		[closestInstitution, ...adaptedInstitutions].find(
			(institution) => institution && institution.id === selectedId,
		) ??
		closestInstitution ??
		adaptedInstitutions[0] ??
		null;

	// The mobile sheet renders outside the page-level dialog, so both sides need
	// the same shared layout id for the QR expand animation.
	const sheetQrLayoutId = sheetInstitution
		? `institution-qr-sheet-${sheetInstitution.id}`
		: undefined;

	const openInstitution = (institution: NormalizedInstitution) => {
		// Desktop shows the QR in the side pane; smaller screens open a bottom sheet.
		if (window.matchMedia("(min-width: 1024px)").matches) {
			setSelectedId(institution.id);
			return;
		}
		setSheetInstitution(institution);
		setIsSheetOpen(true);
	};

	const toggleCategory = (category: CanonicalInstitutionCategory) => {
		handleCategoryChange(
			selectedCategories.includes(category)
				? selectedCategories.filter((c) => c !== category)
				: [...selectedCategories, category],
		);
	};

	const directoryTotal = Object.values(categoryCounts).reduce<number>(
		(sum, count) => sum + (count ?? 0),
		0,
	);

	const chipClassName =
		"group inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-[13.5px] font-medium text-foreground transition-colors duration-150 hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background";
	const chipCountClassName =
		"rounded-full bg-foreground/[0.07] px-1.5 py-px text-[11.5px] font-semibold tabular-nums text-foreground/75 group-aria-pressed:bg-background/20 group-aria-pressed:text-background";

	const renderTile = (
		institution: NormalizedInstitution,
		distanceInMeter?: number,
	) => {
		const name = capitalizeWords(institution.name);
		return (
			<button
				key={institution.id}
				type="button"
				data-cat={institution.category}
				onClick={() => openInstitution(institution)}
				aria-label={`Buka kod QR ${name}`}
				className={cn(
					"flex min-w-0 flex-col rounded-xl border border-border bg-card p-2 text-left transition-[border-color,transform] duration-150 ease-out hover:-translate-y-0.5 hover:border-foreground/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:hover:translate-y-0",
					distanceInMeter !== undefined && "border-primary/60",
					paneInstitution?.id === institution.id &&
						"lg:border-primary lg:ring-1 lg:ring-primary",
				)}
			>
				{institution.qrContent ? (
					<QrCodeDisplay
						decorative
						fluid
						qrContent={institution.qrContent}
						supportedPayment={institution.supportedPayment}
						className="rounded-sm"
					/>
				) : (
					<span className="block aspect-square w-full overflow-hidden rounded-sm bg-white">
						<Image
							src={institution.qrImage}
							alt=""
							width={200}
							height={200}
							className="size-full object-cover object-top"
						/>
					</span>
				)}
				<span className="mt-2 line-clamp-2 min-h-[2.6em] px-0.5 text-[13.5px] font-bold leading-[1.3] text-foreground">
					{name}
				</span>
				<span className="mt-0.5 flex min-w-0 items-center gap-1.5 px-0.5 pb-0.5 text-xs text-muted-foreground">
					{distanceInMeter !== undefined ? (
						<>
							<LocateFixed className="size-3 shrink-0 text-primary" />
							<span className="truncate font-semibold text-primary">
								Terdekat ·{" "}
								{distanceInMeter >= 1000
									? `${(distanceInMeter / 1000).toFixed(1)} km`
									: `${Math.round(distanceInMeter)} m`}
							</span>
						</>
					) : (
						<>
							<span
								aria-hidden
								className="size-2 shrink-0 rounded-full"
								style={{ backgroundColor: "var(--cat-text)" }}
							/>
							<span className="truncate">
								{capitalizeWords(institution.city)}
							</span>
						</>
					)}
				</span>
			</button>
		);
	};

	const tileGridClassName =
		"grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4";

	return (
		<div className="mx-auto w-full max-w-7xl px-4 pb-28 sm:px-6 md:pb-16 lg:px-8">
			<section className="flex flex-col gap-1.5 pb-1 pt-5 sm:flex-row sm:items-end sm:justify-between sm:gap-6 sm:pt-8">
				<h1 className="text-balance text-[26px] font-extrabold leading-[1.1] tracking-[-0.035em] text-foreground sm:text-4xl">
					Imbas, sedekah, selesai.
				</h1>
				<p className="max-w-[42ch] text-sm text-muted-foreground sm:text-right">
					QR DuitNow masjid, surau dan pertubuhan di seluruh Malaysia, dikumpul
					oleh komuniti.
				</p>
			</section>

			<div className="sticky top-0 z-30 -mx-4 space-y-2.5 bg-background/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/85 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
				<div className="flex items-center gap-2">
					<Search
						key={searchResetKey}
						onSearchChange={handleSearch}
						className="min-w-0 flex-1 lg:max-w-xl"
						initialValue={committedQuery}
					/>
					<Button
						onClick={() => getLocation()}
						variant="outline"
						size="icon"
						disabled={isLocating}
						className="size-11 shrink-0"
						aria-label={
							isLocating
								? "Mencari institusi terdekat"
								: "Cari institusi terdekat"
						}
					>
						<LocateFixed
							className={cn("size-4", isLocating && "animate-pulse")}
						/>
					</Button>
					<Button
						onClick={toggleMap}
						variant="outline"
						size="icon"
						aria-pressed={isMapVisible}
						className="size-11 shrink-0"
						aria-label={isMapVisible ? "Sembunyikan peta" : "Tunjukkan peta"}
					>
						<MapIcon className="size-4" />
					</Button>
				</div>
				<fieldset
					aria-label="Tapis negeri dan kategori"
					className="-mx-4 flex min-w-0 gap-1.5 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden"
				>
					<FilterState
						onStateChange={handleStateChange}
						initialState={selectedState}
						className="w-auto shrink-0"
						triggerClassName="h-9 w-auto gap-2 rounded-full bg-card px-3.5 text-[13.5px] font-medium shadow-none [&>span]:line-clamp-none"
					/>
					<button
						type="button"
						aria-pressed={selectedCategories.length === 0}
						onClick={() => handleCategoryChange([])}
						className={chipClassName}
					>
						Semua
						<span className={chipCountClassName}>
							{directoryTotal.toLocaleString("en-MY")}
						</span>
					</button>
					{categories.map((category) => (
						<button
							key={category}
							type="button"
							data-cat={category}
							aria-pressed={selectedCategories.includes(category)}
							onClick={() => toggleCategory(category)}
							className={chipClassName}
						>
							<span
								aria-hidden
								className="size-2 rounded-full"
								style={{ backgroundColor: "var(--cat-text)" }}
							/>
							{getInstitutionCategoryLabel(category)}
							<span className={chipCountClassName}>
								{(categoryCounts[category] ?? 0).toLocaleString("en-MY")}
							</span>
						</button>
					))}
				</fieldset>
			</div>

			{banner && <div className="mt-1">{banner}</div>}

			<CollapsibleCustomMap
				isVisible={isMapVisible}
				showAll={true}
				filteredInstitutions={mapInstitutions}
			/>

			{isMapLoading && isMapVisible && (
				<p className="mt-3 text-xs text-muted-foreground">
					Peta sedang memuatkan institusi...
				</p>
			)}

			<div className="flex items-baseline justify-between gap-3 pb-3 pt-5">
				<h2 className="text-sm font-bold text-foreground">
					{pagination.total.toLocaleString("en-MY")}{" "}
					{isFiltered ? "padanan" : "institusi"}
				</h2>
				{isFiltered && (
					<button
						type="button"
						onClick={clearFilters}
						className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
					>
						<RotateCcw className="size-3.5" />
						Set semula
					</button>
				)}
			</div>

			{locationError && (
				<p className="-mt-1 mb-3 flex items-start gap-1.5 text-xs text-muted-foreground">
					<Info className="mt-px size-3.5 shrink-0" />
					{locationError}
				</p>
			)}

			<div className="lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-8 xl:grid-cols-[minmax(0,1fr)_380px]">
				<div className="min-w-0">
					{isLoading ? (
						<div className={tileGridClassName}>
							{Array.from({ length: 12 }).map((_, idx) => (
								<div
									key={idx}
									className="rounded-xl border border-border bg-card p-2"
								>
									<Skeleton className="aspect-square w-full rounded-sm" />
									<Skeleton className="mt-2 h-4 w-4/5" />
									<Skeleton className="mt-1.5 h-3 w-1/2" />
								</div>
							))}
						</div>
					) : displayedInstitutions.length === 0 ? (
						<div className="flex min-h-48 flex-col items-center justify-center gap-4 rounded-xl border border-dashed border-border p-6 text-center">
							<div className="space-y-1">
								<p className="text-sm font-semibold text-foreground">
									Tiada institusi dijumpai.
								</p>
								<p className="max-w-sm text-sm text-muted-foreground">
									Cuba kosongkan carian atau tapis semula senarai QR.
								</p>
							</div>
							<div className="flex flex-wrap justify-center gap-2">
								<Button type="button" variant="outline" onClick={clearFilters}>
									Set semula carian
								</Button>
								<Button asChild variant="outline">
									<Link href="/contribute">Sumbang QR</Link>
								</Button>
							</div>
						</div>
					) : (
						<div className={tileGridClassName}>
							{closestInstitution &&
								renderTile(
									closestInstitution,
									closestInstitution.distanceToCurrentUserInMeter,
								)}
							{filteredDisplayedInstitutions.map((institution) =>
								renderTile(institution),
							)}
						</div>
					)}

					{isLoadingMore && pagination.hasMore && (
						<div className={cn(tileGridClassName, "mt-3")}>
							{Array.from({ length: 8 }).map((_, idx) => (
								<Skeleton key={idx} className="aspect-[4/5] rounded-xl" />
							))}
						</div>
					)}
					<div ref={lastPostElementRef} aria-hidden className="h-px" />
				</div>

				<aside
					aria-label="Kod QR dipilih"
					className="sticky top-[132px] hidden rounded-xl border border-border bg-card p-6 lg:block"
				>
					{paneInstitution ? (
						<InstitutionQrPanel
							key={paneInstitution.id}
							institution={paneInstitution}
						/>
					) : (
						<p className="py-24 text-center text-sm text-muted-foreground">
							Pilih institusi untuk lihat kod QR.
						</p>
					)}
				</aside>
			</div>

			<Drawer
				open={isSheetOpen}
				// The full-screen QR sits above this sheet. Disable sheet dismissal
				// while it is open so clicks inside the QR do not close both layers.
				dismissible={!isQrFullscreenOpen}
				onOpenChange={(open) => {
					setIsSheetOpen(open);
					if (!open) setIsQrFullscreenOpen(false);
				}}
			>
				<DrawerContent
					className="max-h-[92svh]"
					// The full-screen QR sits above this sheet. Radix would otherwise close
					// both layers on Escape, so close the QR and keep the sheet open.
					onEscapeKeyDown={(event) => {
						if (!isQrFullscreenOpen) return;
						event.preventDefault();
						setIsQrFullscreenOpen(false);
					}}
				>
					<DrawerTitle className="sr-only">
						{sheetInstitution
							? `Kod QR ${capitalizeWords(sheetInstitution.name)}`
							: "Kod QR"}
					</DrawerTitle>
					<DrawerDescription className="sr-only">
						Imbas, muat turun atau kongsi kod QR ini.
					</DrawerDescription>
					<div className="overflow-y-auto px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-4">
						{sheetInstitution && (
							<InstitutionQrPanel
								key={sheetInstitution.id}
								institution={sheetInstitution}
								titleAs="h3"
								onRequestFullscreen={(opener) => {
									fullscreenOpenerRef.current = opener;
									setIsQrFullscreenOpen(true);
								}}
								qrLayoutId={sheetQrLayoutId}
								className="mx-auto max-w-md"
							/>
						)}
					</div>
				</DrawerContent>
			</Drawer>

			{sheetInstitution?.qrContent && (
				<FullscreenQrDialog
					open={isQrFullscreenOpen}
					onOpenChange={setIsQrFullscreenOpen}
					openerRef={fullscreenOpenerRef}
					name={sheetInstitution.name}
					slug={sheetInstitution.slug}
					category={sheetInstitution.category}
					city={sheetInstitution.city}
					state={sheetInstitution.state}
					qrContent={sheetInstitution.qrContent}
					supportedPayment={sheetInstitution.supportedPayment}
					qrLayoutId={sheetQrLayoutId}
				/>
			)}

			<ScrollToTopButton />

			{/* Rawak is a signature feature; on phones it stays one thumb-tap away. */}
			<Link
				href="/rawak"
				className={cn(
					"fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] left-1/2 z-40 inline-flex h-12 -translate-x-1/2 items-center gap-2 rounded-full bg-primary pl-4 pr-5 text-sm font-bold text-primary-foreground shadow-[0_8px_24px_-8px_rgb(0_0_0/0.5)] transition-[opacity,transform] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:scale-95 md:hidden",
					isSheetOpen && "pointer-events-none opacity-0",
				)}
			>
				<Shuffle className="size-5" />
				Sedekah Rawak
			</Link>
		</div>
	);
}
