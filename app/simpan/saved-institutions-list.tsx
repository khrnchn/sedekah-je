"use client";

import { QrCode, Star } from "lucide-react";
import Link from "next/link";
import { useRef } from "react";
import { SaveInstitutionButton } from "@/components/institution/save-button";
import { Button, buttonVariants } from "@/components/ui/button";
import { useSavedInstitutions } from "@/hooks/use-saved-institutions";
import {
	getInstitutionCategoryLabel,
	normalizeInstitutionCategory,
} from "@/lib/institution-categories";
import { capitalizeWords, cn } from "@/lib/utils";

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
					const href = `/${category}/${encodeURIComponent(institution.slug)}?from=simpan`;

					const name = capitalizeWords(institution.name);
					const location = [institution.city, institution.state]
						.filter(Boolean)
						.map(capitalizeWords)
						.join(", ");

					return (
						<li
							key={institution.slug}
							className="flex min-w-0 flex-col rounded-xl border border-border bg-card p-4 pb-2"
						>
							{/* Keep full navigation so the service worker requires a fresh QR. */}
							<a
								href={href}
								data-cat={category}
								aria-label={[`Lihat QR untuk ${name}`, location]
									.filter(Boolean)
									.join(", ")}
								className="group flex flex-1 flex-col rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-card"
							>
								<h2 className="text-lg font-bold leading-snug text-foreground [overflow-wrap:anywhere]">
									{name}
								</h2>
								<p className="mt-1.5 flex items-start gap-2 pb-5 text-sm text-muted-foreground">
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
								<span
									className={cn(
										buttonVariants({ size: "lg" }),
										"mt-auto h-12 w-full gap-2 text-base font-semibold group-hover:bg-primary/90",
									)}
								>
									<QrCode className="size-5" aria-hidden /> Lihat QR
								</span>
							</a>
							<SaveInstitutionButton
								institution={institution}
								onRemovedFocus={() => focusAfterRemoval(index)}
								className="mt-2 self-center"
							/>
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
