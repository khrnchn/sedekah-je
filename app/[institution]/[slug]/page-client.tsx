"use client";

import {
	ExternalLink,
	Facebook,
	Globe,
	Instagram,
	type LucideIcon,
	MapIcon,
	Navigation,
} from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import type { Institution } from "@/app/types/institutions";
import { BankAccountSection } from "@/components/institution/bank-account-section";
import { FridayReminderButton } from "@/components/institution/friday-reminder-button";
import { InstitutionQrPanel } from "@/components/institution/institution-qr-panel";
import CollapsibleCustomMap from "@/components/map/custom-map";
import { Button } from "@/components/ui/button";
import {
	getInstitutionCategoryLabel,
	normalizeInstitutionCategory,
} from "@/lib/institution-categories";
import type { PublicInstitutionDetails } from "@/lib/queries/public-institution";
import { capitalizeWords } from "@/lib/utils";

type Props = {
	institution: PublicInstitutionDetails;
	children?: ReactNode;
};

const socialLabels = {
	facebook: "Facebook",
	instagram: "Instagram",
	website: "Laman web",
} as const;

const socialIcons: Record<keyof typeof socialLabels, LucideIcon> = {
	facebook: Facebook,
	instagram: Instagram,
	website: Globe,
};

export function InstitutionPageClient({ institution, children }: Props) {
	const category = normalizeInstitutionCategory(institution.category);
	const coords =
		Array.isArray(institution.coords) && institution.coords.length === 2
			? (institution.coords as [number, number])
			: null;
	const [isMapVisible, setIsMapVisible] = useState(false);

	// The map is open by default where there is room for it beside the QR.
	useEffect(() => {
		if (coords && window.matchMedia("(min-width: 1024px)").matches) {
			setIsMapVisible(true);
		}
	}, [coords]);

	const panelInstitution: Institution = {
		...institution,
		category,
		description: institution.description || undefined,
		supportedPayment: institution.supportedPayment || undefined,
		coords: coords ?? undefined,
		qrImage: institution.qrImage || "",
		qrContent: institution.qrContent || undefined,
	};

	const description = institution.description?.trim();
	const socialLinks = Object.entries(institution.socialMedia ?? {}).filter(
		(entry): entry is [keyof typeof socialLabels, string] =>
			Boolean(entry[1]) && entry[0] in socialLabels,
	);

	const details = [
		{ label: "Kategori", value: getInstitutionCategoryLabel(category) },
		{
			label: "Lokasi",
			value: `${capitalizeWords(institution.city)}, ${capitalizeWords(institution.state)}`,
		},
		institution.address
			? { label: "Alamat", value: institution.address }
			: null,
	].filter((item): item is { label: string; value: string } => item !== null);

	return (
		<div className="grid gap-6 lg:grid-cols-[400px_minmax(0,1fr)] lg:items-start lg:gap-10">
			<div className="rounded-xl border border-border bg-card p-5 sm:p-6 lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:overflow-y-auto lg:overscroll-contain">
				<InstitutionQrPanel
					institution={panelInstitution}
					titleAs="h1"
					hideDetailsLink
				/>
				<FridayReminderButton
					institution={{
						id: institution.id,
						name: capitalizeWords(institution.name),
						category,
						slug: institution.slug,
					}}
					className="mt-3 w-full"
				/>
				{institution.isVerified && (
					<p className="mt-4 text-center">
						<span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
							Disahkan
						</span>
					</p>
				)}
				{institution.approvedMonth && (
					<p className="mt-3 text-center text-xs text-muted-foreground">
						QR diluluskan penyemak{" "}
						{new Intl.DateTimeFormat("ms-MY", {
							month: "long",
							year: "numeric",
							timeZone: "UTC",
						}).format(Date.parse(institution.approvedMonth + "-01"))}
					</p>
				)}
			</div>

			<div className="flex min-w-0 flex-col gap-6">
				<BankAccountSection
					institutionId={institution.id}
					institutionName={institution.name}
					accounts={institution.bankAccounts}
				/>

				<section
					aria-labelledby="institution-about"
					className="rounded-xl border border-border bg-card p-5 sm:p-6"
				>
					<h2
						id="institution-about"
						className="text-base font-bold tracking-[-0.01em] text-foreground"
					>
						Tentang institusi
					</h2>
					{description && (
						<p className="mt-2 max-w-[65ch] text-sm leading-relaxed text-muted-foreground">
							{description}
						</p>
					)}
					<dl className="mt-4 divide-y divide-border border-t border-border text-sm">
						{details.map((item) => (
							<div
								key={item.label}
								className="grid grid-cols-[96px_minmax(0,1fr)] gap-3 py-2.5"
							>
								<dt className="text-muted-foreground">{item.label}</dt>
								<dd className="font-medium text-foreground">{item.value}</dd>
							</div>
						))}
					</dl>
					{socialLinks.length > 0 && (
						<div className="mt-4 flex flex-wrap gap-2">
							{socialLinks.map(([key, url]) => {
								const Icon = socialIcons[key];
								return (
									<Button
										key={key}
										asChild
										variant="outline"
										size="sm"
										className="gap-2"
									>
										<a href={url} target="_blank" rel="noopener noreferrer">
											<Icon className="size-4" />
											{socialLabels[key]}
											<ExternalLink className="size-3 text-muted-foreground" />
										</a>
									</Button>
								);
							})}
						</div>
					)}
				</section>

				{coords && (
					<section
						aria-labelledby="institution-map"
						className="rounded-xl border border-border bg-card p-5 sm:p-6"
					>
						<div className="flex flex-wrap items-center justify-between gap-3">
							<h2
								id="institution-map"
								className="text-base font-bold tracking-[-0.01em] text-foreground"
							>
								Peta
							</h2>
							<div className="flex flex-wrap gap-2">
								<Button asChild variant="outline" size="sm" className="gap-2">
									<a
										href={`https://www.google.com/maps/search/?api=1&query=${coords[0]},${coords[1]}`}
										target="_blank"
										rel="noopener noreferrer"
									>
										<Navigation className="size-4" />
										Google Maps
									</a>
								</Button>
								<Button asChild variant="outline" size="sm" className="gap-2">
									<a
										href={`https://waze.com/ul?ll=${coords[0]},${coords[1]}&navigate=yes`}
										target="_blank"
										rel="noopener noreferrer"
									>
										<Navigation className="size-4" />
										Waze
									</a>
								</Button>
								<Button
									variant="ghost"
									size="sm"
									className="gap-2"
									onClick={() => setIsMapVisible((visible) => !visible)}
									aria-expanded={isMapVisible}
								>
									<MapIcon className="size-4" />
									{isMapVisible ? "Sembunyikan" : "Tunjukkan peta"}
								</Button>
							</div>
						</div>
						<div className="mt-4 empty:hidden">
							<CollapsibleCustomMap
								isVisible={isMapVisible}
								marker={{
									coords,
									name: institution.name,
									category,
									city: institution.city,
								}}
							/>
						</div>
					</section>
				)}

				{children}
			</div>
		</div>
	);
}
