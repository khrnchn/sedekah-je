"use client";

import { Info, Search, Star } from "lucide-react";
import Link from "next/link";
import { useRef } from "react";
import { FridayReminderButton } from "@/components/institution/friday-reminder-button";
import { SaveInstitutionButton } from "@/components/institution/save-button";
import { Button } from "@/components/ui/button";
import { useSavedInstitutions } from "@/hooks/use-saved-institutions";
import {
	getInstitutionCategoryLabel,
	normalizeInstitutionCategory,
} from "@/lib/institution-categories";
import { capitalizeWords } from "@/lib/utils";
import { SavedQr } from "./saved-qr";

const actionClass =
	"flex-1 gap-2 px-3 text-base font-semibold before:absolute before:inset-x-0 before:bottom-14 before:top-0";

export function SavedInstitutionsList() {
	const saved = useSavedInstitutions();
	const listRef = useRef<HTMLUListElement>(null);
	const findRef = useRef<HTMLAnchorElement>(null);
	function focusAfterRemoval(index: number) {
		const links = listRef.current?.querySelectorAll<HTMLElement>(
			"[data-saved-action]",
		);
		const next = links?.[index] ?? links?.[index - 1] ?? findRef.current;
		next?.focus();
	}

	if (saved.length === 0) {
		return (
			<div className="rounded-xl border border-dashed border-border p-10 text-center">
				<span className="mx-auto flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
					<Star className="size-6" aria-hidden />
				</span>
				<p className="mt-4 text-sm font-medium text-foreground">
					Belum ada institusi disimpan.
				</p>
				<p className="mx-auto mt-1 max-w-[42ch] text-sm text-muted-foreground">
					Buka halaman institusi dan tekan ikon bintang untuk menyimpannya di
					sini.
				</p>
				<Button asChild size="lg" className="mt-5 text-base">
					<Link ref={findRef} href="/">
						Cari institusi
					</Link>
				</Button>
			</div>
		);
	}

	return (
		<div className="space-y-4">
			{saved.some(({ id }) => id === undefined) && (
				<p
					id="saved-search-hint"
					className="flex items-start gap-2 rounded-xl bg-muted px-4 py-3 text-sm text-foreground"
				>
					<Info className="mt-0.5 size-4 shrink-0" aria-hidden />
					<span>
						Selepas tekan <strong>Cari semula</strong>, semak nama dan lokasi
						institusi.
					</span>
				</p>
			)}
			<ul ref={listRef} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
				{saved.map((institution, index) => {
					const category = normalizeInstitutionCategory(institution.category);
					const id = institution.id;
					const name = capitalizeWords(institution.name);
					const location = [institution.city, institution.state]
						.filter(Boolean)
						.map(capitalizeWords)
						.join(", ");

					return (
						<li
							key={institution.slug}
							data-cat={category}
							className="relative flex min-w-0 flex-col rounded-xl border border-border bg-card p-3.5"
						>
							<h2 className="text-base font-bold leading-snug text-foreground [overflow-wrap:anywhere]">
								{name}
							</h2>
							<p className="mt-1 flex items-start gap-2 pb-3 text-sm text-muted-foreground">
								<span
									aria-hidden
									className="mt-1.5 size-2 shrink-0 rounded-full"
									style={{ backgroundColor: "var(--cat-text)" }}
								/>
								<span className="[overflow-wrap:anywhere]">
									{getInstitutionCategoryLabel(category)}
									{location && ` · ${location}`}
								</span>
							</p>
							{id !== undefined && (
								// Sits above the QR link's stretched hit area.
								<FridayReminderButton
									institution={{
										id,
										name,
										category,
										slug: institution.slug,
									}}
									nameInLabel
									className="relative z-10 mb-3 mt-auto w-full"
								/>
							)}
							<div
								className={
									id === undefined
										? "mt-auto flex items-center gap-3"
										: "flex items-center gap-3"
								}
							>
								{id === undefined ? (
									<Button asChild size="lg" className={actionClass}>
										<a
											data-saved-action=""
											href={`/?search=${encodeURIComponent(institution.name)}`}
											aria-describedby="saved-search-hint"
											aria-label={["Cari semula " + name, location]
												.filter(Boolean)
												.join(", ")}
										>
											<Search className="size-5" aria-hidden />
											Cari semula
										</a>
									</Button>
								) : (
									<SavedQr
										id={id}
										className={actionClass}
										label={["Lihat QR untuk " + name, location]
											.filter(Boolean)
											.join(", ")}
									/>
								)}
								<SaveInstitutionButton
									institution={institution}
									onRemovedFocus={() => focusAfterRemoval(index)}
								/>
							</div>
						</li>
					);
				})}
			</ul>
			<p className="text-sm text-muted-foreground">
				{saved.length} institusi disimpan dalam pelayar ini sahaja.
			</p>
		</div>
	);
}
