"use client";

import { QrCode, Search, Star } from "lucide-react";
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

export function SavedInstitutionsList() {
	const saved = useSavedInstitutions();
	const listRef = useRef<HTMLUListElement>(null);
	const findRef = useRef<HTMLAnchorElement>(null);
	function focusAfterRemoval(index: number) {
		const links = listRef.current?.querySelectorAll("a");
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
			<p className="text-sm text-muted-foreground">
				{saved.length} institusi disimpan pada peranti ini.
			</p>

			<ul ref={listRef} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
				{saved.map((institution, index) => {
					const category = normalizeInstitutionCategory(institution.category);
					const id = institution.id;
					// An old slug can belong to another institution. Let users confirm a directory result.
					const href =
						id === undefined
							? `/?search=${encodeURIComponent(institution.name)}`
							: `/${category}/${encodeURIComponent(institution.slug)}?from=simpan`;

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
							{id === undefined ? (
								<p className="mb-3 mt-auto text-sm text-muted-foreground">
									Semak nama dan lokasi dalam hasil carian sebelum membuka kod
									QR atau menetapkan peringatan.
								</p>
							) : (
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
							<div className="flex items-center gap-3">
								{/* Extend the link over the details, leaving the removal action separate. */}
								<Button
									asChild
									size="lg"
									className="flex-1 gap-2 px-3 text-base font-semibold before:absolute before:inset-x-0 before:bottom-14 before:top-0"
								>
									<a
										href={href}
										aria-label={[
											id === undefined
												? `Cari semula ${name}`
												: `Lihat QR untuk ${name}`,
											location,
										]
											.filter(Boolean)
											.join(", ")}
									>
										{id === undefined ? (
											<>
												<Search className="size-5" aria-hidden /> Cari semula
											</>
										) : (
											<>
												<QrCode className="size-5" aria-hidden /> Lihat QR
											</>
										)}
									</a>
								</Button>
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
				Simpanan hanya tersedia dalam pelayar ini dan tidak disegerakkan dengan
				akaun anda.
			</p>
		</div>
	);
}
