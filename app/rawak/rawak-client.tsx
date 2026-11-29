"use client";

import { QrCode, RotateCcw, Shuffle } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Institution as OldInstitution } from "@/app/types/institutions";
import FilterState from "@/components/filter-state";
import GetdoaFooter from "@/components/getdoa-footer";
import { InstitutionQrPanel } from "@/components/institution/institution-qr-panel";
import PageFooter from "@/components/layout/page-footer";
import PageHeader from "@/components/layout/page-header";
import { Header } from "@/components/shared/header";
import PageSection from "@/components/shared/page-section";
import { Button } from "@/components/ui/button";
import {
	type CanonicalInstitutionCategory,
	getInstitutionCategoryLabel,
	normalizeInstitutionCategory,
} from "@/lib/institution-categories";
import { categories } from "@/lib/institution-constants";
import type { PublicInstitution } from "@/lib/queries/public-institution";
import { cn, removeDuplicateInstitutions } from "@/lib/utils";

type Props = {
	initialInstitutions: Array<PublicInstitution & { updatedAt: Date | null }>;
};
type NormalizedInstitution = Omit<OldInstitution, "category"> & {
	category: CanonicalInstitutionCategory;
};

const chipClassName =
	"group inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-[13.5px] font-medium text-foreground transition-colors duration-150 hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background";
const chipCountClassName =
	"rounded-full bg-foreground/[0.07] px-1.5 py-px text-[11.5px] font-semibold tabular-nums text-foreground/75 group-aria-pressed:bg-background/20 group-aria-pressed:text-background";

export function RawakClient({ initialInstitutions }: Props) {
	const [randomInstitution, setRandomInstitution] =
		useState<NormalizedInstitution | null>(null);
	const [selectedCategories, setSelectedCategories] = useState<
		CanonicalInstitutionCategory[]
	>([]);
	const [selectedState, setSelectedState] = useState<string>("");
	const resultRef = useRef<HTMLDivElement>(null);
	const inlineButtonRef = useRef<HTMLDivElement>(null);
	const [isInlineButtonVisible, setIsInlineButtonVisible] = useState(true);

	// The mobile bottom bar only appears once the main button scrolls out of view.
	useEffect(() => {
		const node = inlineButtonRef.current;
		if (!node) return;
		const observer = new IntersectionObserver(([entry]) =>
			setIsInlineButtonVisible(entry.isIntersecting),
		);
		observer.observe(node);
		return () => observer.disconnect();
	}, []);

	const institutions = useMemo(() => {
		const adapted = initialInstitutions.map((inst) => ({
			...inst,
			category: normalizeInstitutionCategory(inst.category),
			description: inst.description || undefined,
			supportedPayment: inst.supportedPayment || undefined,
			coords: inst.coords || undefined,
			qrImage: inst.qrImage || "",
			qrContent: inst.qrContent || undefined,
		})) as NormalizedInstitution[];
		return removeDuplicateInstitutions(adapted);
	}, [initialInstitutions]);

	const inSelectedState = useMemo(
		() =>
			institutions.filter(
				(institution) =>
					selectedState === "" || institution.state === selectedState,
			),
		[institutions, selectedState],
	);

	const filteredInstitutions = useMemo(
		() =>
			inSelectedState.filter(
				(institution) =>
					selectedCategories.length === 0 ||
					selectedCategories.includes(institution.category),
			),
		[inSelectedState, selectedCategories],
	);

	const isFiltered = selectedCategories.length > 0 || selectedState !== "";

	const pickRandom = () => {
		if (filteredInstitutions.length === 0) return;
		const pool =
			filteredInstitutions.length > 1 && randomInstitution
				? filteredInstitutions.filter((i) => i.id !== randomInstitution.id)
				: filteredInstitutions;
		setRandomInstitution(pool[Math.floor(Math.random() * pool.length)]);
		// On narrow screens the result sits below the controls.
		if (!window.matchMedia("(min-width: 1024px)").matches) {
			requestAnimationFrame(() =>
				resultRef.current?.scrollIntoView({
					behavior: "smooth",
					block: "start",
				}),
			);
		}
	};

	const toggleCategory = (category: CanonicalInstitutionCategory) => {
		setSelectedCategories((current) =>
			current.includes(category)
				? current.filter((c) => c !== category)
				: [...current, category],
		);
	};

	const resetFilters = () => {
		setSelectedCategories([]);
		setSelectedState("");
	};

	return (
		<>
			<Header />
			<main>
				<PageSection>
					<div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-start lg:gap-12">
						<div className="flex min-w-0 flex-col gap-6">
							<PageHeader
								title="Sedekah Rawak"
								description="Tak pasti nak sedekah ke mana? Biar kami pilihkan satu institusi untuk anda."
							/>

							<div className="flex flex-col gap-2">
								<div className="flex items-center justify-between gap-3">
									<span className="text-sm font-semibold text-foreground">
										Negeri
									</span>
									{isFiltered && (
										<button
											type="button"
											onClick={resetFilters}
											className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
										>
											<RotateCcw className="size-3.5" />
											Set semula
										</button>
									)}
								</div>
								<FilterState
									onStateChange={setSelectedState}
									initialState={selectedState}
									className="sm:max-w-xs"
								/>
							</div>

							<fieldset className="flex min-w-0 flex-col">
								<legend className="mb-2 text-sm font-semibold text-foreground">
									Kategori
								</legend>
								<div className="flex flex-wrap gap-1.5">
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
												{inSelectedState
													.filter((i) => i.category === category)
													.length.toLocaleString("en-MY")}
											</span>
										</button>
									))}
								</div>
							</fieldset>

							<div
								ref={inlineButtonRef}
								className="flex flex-col gap-2 sm:max-w-md"
							>
								<Button
									type="button"
									size="lg"
									onClick={pickRandom}
									disabled={filteredInstitutions.length === 0}
									className="h-12 gap-2 text-base"
								>
									<Shuffle className="size-5" />
									{randomInstitution ? "Jana lagi" : "Jana QR Rawak"}
								</Button>
								<p className="text-xs text-muted-foreground">
									{filteredInstitutions.length === 0
										? "Tiada institusi sepadan pilihan. Cuba kurangkan tapisan."
										: `Dipilih secara rawak daripada ${filteredInstitutions.length.toLocaleString("en-MY")} institusi.`}
								</p>
							</div>
						</div>

						<div
							ref={resultRef}
							className="scroll-mt-4 rounded-xl border border-border bg-card p-5 sm:p-6 lg:sticky lg:top-6"
							aria-live="polite"
						>
							{randomInstitution ? (
								<InstitutionQrPanel
									key={randomInstitution.id}
									institution={randomInstitution}
								/>
							) : (
								// Same footprint as a filled panel, so the layout holds still on the first pick.
								<div className="flex flex-col">
									<div className="h-7 w-3/4 rounded-md bg-muted" />
									<div className="mt-2 h-4 w-1/2 rounded-md bg-muted/70" />
									<div className="mx-auto mt-4 grid aspect-square w-full max-w-[300px] place-items-center rounded-xl border-2 border-dashed border-border">
										<div className="flex flex-col items-center gap-2 px-6 text-center">
											<QrCode className="size-8 text-muted-foreground" />
											<p className="text-sm text-muted-foreground">
												Tekan{" "}
												<span className="font-semibold text-foreground">
													Jana QR Rawak
												</span>{" "}
												untuk dapatkan satu institusi.
											</p>
										</div>
									</div>
									<div className="mt-5 grid grid-cols-3 gap-2">
										{[0, 1, 2].map((i) => (
											<div
												key={i}
												className="h-[62px] rounded-md bg-muted/70"
											/>
										))}
									</div>
								</div>
							)}
						</div>
					</div>

					<GetdoaFooter />
				</PageSection>
			</main>
			<PageFooter />

			{randomInstitution && (
				<>
					{/* Keeps the footer clear of the fixed bar below. */}
					<div aria-hidden className="h-20 lg:hidden" />
					<div
						className={cn(
							"fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur transition-transform duration-200 ease-out lg:hidden",
							"pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]",
							isInlineButtonVisible && "pointer-events-none translate-y-full",
						)}
						aria-hidden={isInlineButtonVisible}
					>
						<Button
							type="button"
							size="lg"
							onClick={pickRandom}
							disabled={filteredInstitutions.length === 0}
							tabIndex={isInlineButtonVisible ? -1 : undefined}
							className="h-12 w-full gap-2 text-base"
						>
							<Shuffle className="size-5" />
							Jana lagi
						</Button>
					</div>
				</>
			)}
		</>
	);
}
