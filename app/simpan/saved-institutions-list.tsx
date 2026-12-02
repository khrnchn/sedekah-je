"use client";

import { Star } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import QrCodeDisplay from "@/components/institution/qr-code-display";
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
					Tekan ikon bintang pada mana-mana institusi untuk simpan kod QRnya di
					sini.
				</p>
				<Button asChild className="mt-5">
					<Link href="/">Cari institusi</Link>
				</Button>
			</div>
		);
	}

	return (
		<div className="space-y-4">
			<p className="text-sm text-muted-foreground">
				{saved.length} institusi disimpan pada peranti ini.
			</p>

			<ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
				{saved.map((institution) => {
					const category = normalizeInstitutionCategory(institution.category);
					const href = `/${category}/${institution.slug}`;

					return (
						<li
							key={institution.slug}
							className="rounded-xl border border-border bg-card p-3"
						>
							<div className="flex items-start gap-3">
								<Link
									href={href}
									className="w-24 shrink-0 overflow-hidden rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
								>
									{institution.qrContent ? (
										<QrCodeDisplay
											decorative
											fluid
											qrContent={institution.qrContent}
											supportedPayment={
												institution.supportedPayment ?? undefined
											}
										/>
									) : institution.qrImage ? (
										<Image
											src={institution.qrImage}
											alt={`Kod QR untuk ${institution.name}`}
											width={96}
											height={96}
											className="aspect-square w-full rounded-lg object-cover object-top"
										/>
									) : (
										<span className="flex aspect-square w-full items-center justify-center rounded-lg bg-muted text-muted-foreground">
											<Star className="size-5" aria-hidden />
										</span>
									)}
								</Link>

								<div className="min-w-0 flex-1">
									<Link
										href={href}
										className="line-clamp-2 text-sm font-bold leading-snug text-foreground underline-offset-4 hover:underline"
									>
										{capitalizeWords(institution.name)}
									</Link>
									<p className="mt-1 text-xs text-muted-foreground">
										{getInstitutionCategoryLabel(category)} ·{" "}
										{capitalizeWords(institution.city)}
									</p>
									<SaveInstitutionButton
										institution={institution}
										showLabel
										className="-ml-2 mt-1.5"
									/>
								</div>
							</div>
						</li>
					);
				})}
			</ul>

			<p className="text-xs text-muted-foreground">
				Senarai ini disimpan pada pelayar peranti ini sahaja, bukan pada akaun
				anda.
			</p>
		</div>
	);
}
