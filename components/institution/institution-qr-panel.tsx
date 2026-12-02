"use client";

import {
	Code2,
	Copy,
	DownloadIcon,
	Eye,
	Loader2,
	Share2,
	User,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { toast } from "sonner";
import type { Institution } from "@/app/types/institutions";
import Share, { shareToPlatform } from "@/components/share";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/hooks/use-auth";
import { getClaimEligibility } from "@/lib/features/claim-institution/actions";
import {
	getInstitutionCategoryLabel,
	normalizeInstitutionCategory,
} from "@/lib/institution-categories";
import { paymentBrands } from "@/lib/payment-brands";
import {
	copyCanvasToClipboard,
	downloadCanvas,
	renderQrCanvas,
} from "@/lib/qr-image";
import { capitalizeWords, cn, slugify } from "@/lib/utils";
import { ClaimModal } from "./claim-modal";
import { EmbedDialog } from "./embed-dialog";
import QrCodeDisplay from "./qr-code-display";
import { ReportQrButton } from "./report-qr-button";
import { SaveInstitutionButton } from "./save-button";

const paymentLogos = {
	duitnow: { src: "/icons/duitnow.png", label: "DuitNow", width: 20 },
	tng: { src: "/icons/tng.png", label: "TNG eWallet", width: 20 },
	boost: { src: "/icons/boost.png", label: "Boost", width: 20 },
	toyyibpay: {
		src: "/icons/toyyibpay-wordmark.png",
		label: "toyyibPay",
		width: 44,
	},
} as const;

type Props = {
	institution: Institution;
	/** Heading level differs: the desktop pane sits under the page h1, the sheet is its own dialog. */
	titleAs?: "h1" | "h2" | "h3";
	/** Hide the "Butiran" action when already on the institution page. */
	hideDetailsLink?: boolean;
	className?: string;
};

export function InstitutionQrPanel({
	institution,
	titleAs: Title = "h2",
	hideDetailsLink = false,
	className,
}: Props) {
	const { id, name, slug, category, city, state, qrImage, qrContent } =
		institution;
	const supportedPayment = institution.supportedPayment ?? [];
	const qrRef = useRef<HTMLDivElement>(null);
	const [isDownloading, setIsDownloading] = useState(false);
	const [isCheckingClaim, setIsCheckingClaim] = useState(false);
	const [showClaimModal, setShowClaimModal] = useState(false);
	const [showEmbedDialog, setShowEmbedDialog] = useState(false);
	const { isAuthenticated, isLoading: isAuthLoading } = useAuth();

	const displayName = capitalizeWords(name);
	const resolvedSlug = slug ?? slugify(name);
	const normalizedCategory = normalizeInstitutionCategory(category);
	const href = `/${normalizedCategory}/${resolvedSlug}`;

	const getQrCanvas = () =>
		renderQrCanvas({
			svg: qrContent ? qrRef.current?.querySelector("svg") : null,
			qrImage,
			name: displayName,
			supportedPayment,
		});

	const handleDownload = async () => {
		setIsDownloading(true);
		try {
			downloadCanvas(await getQrCanvas(), `sedekahje-${resolvedSlug}.png`);
			toast.success("Berjaya memuat turun kod QR.");
		} catch (error) {
			console.error("Download error:", error);
			toast.error("Gagal memuat turun kod QR. Cuba lagi.");
		} finally {
			setIsDownloading(false);
		}
	};

	const handleCopyQr = async () => {
		const toastId = toast.loading("Menyalin kod QR...");
		try {
			await copyCanvasToClipboard(await getQrCanvas());
			toast.success("Berjaya menyalin kod QR ke papan klip.", { id: toastId });
		} catch (error) {
			console.error("Copy QR error:", error);
			toast.error(
				"Gagal menyalin kod QR. Muat turun imej sebagai alternatif.",
				{
					id: toastId,
				},
			);
		}
	};

	const handleClaimClick = async () => {
		setIsCheckingClaim(true);
		try {
			const { status } = await getClaimEligibility(id);
			if (status === "claimable") setShowClaimModal(true);
			else if (status === "pending")
				toast.info(
					"Anda sudah mempunyai permohonan tuntutan yang belum selesai untuk institusi ini.",
				);
			else if (status === "owned") toast.info("Institusi ini sudah dituntut.");
			else toast.error("Sila log masuk untuk menuntut institusi ini.");
		} catch {
			toast.error("Gagal menyemak status tuntutan. Cuba lagi.");
		} finally {
			setIsCheckingClaim(false);
		}
	};

	return (
		<div className={cn("flex flex-col", className)}>
			<div className="flex items-start justify-between gap-2">
				<Title className="text-balance text-xl font-bold leading-tight tracking-[-0.02em] text-foreground">
					{displayName}
				</Title>
				<SaveInstitutionButton
					institution={{
						slug: resolvedSlug,
						name: displayName,
						category: normalizedCategory,
						city,
						state,
						qrContent: qrContent ?? null,
						qrImage: qrImage || null,
						supportedPayment:
							supportedPayment.length > 0 ? supportedPayment : null,
					}}
					className="-mr-2 -mt-1 h-8 w-8"
				/>
			</div>
			<p
				data-cat={normalizedCategory}
				className="mt-1 flex items-center gap-2 text-sm text-muted-foreground"
			>
				<span
					aria-hidden
					className="size-2 shrink-0 rounded-full"
					style={{ backgroundColor: "var(--cat-text)" }}
				/>
				{getInstitutionCategoryLabel(category)} · {capitalizeWords(city)},{" "}
				{capitalizeWords(state)}
			</p>

			<div ref={qrRef} className="mx-auto mt-4 w-full max-w-[300px]">
				{qrContent ? (
					<QrCodeDisplay
						decorative
						fluid
						qrContent={qrContent}
						supportedPayment={supportedPayment}
						className="rounded-xl shadow-[0_8px_24px_-12px_rgb(0_0_0/0.35)]"
					/>
				) : (
					<Image
						src={qrImage}
						alt={`Kod QR untuk ${displayName}`}
						width={300}
						height={300}
						className="aspect-square w-full rounded-xl object-cover object-top"
					/>
				)}
			</div>

			{supportedPayment.length > 0 && (
				<p className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
					Imbas dengan
					{supportedPayment.map((payment) => {
						const logo = paymentLogos[payment];
						return (
							<span
								key={payment}
								className="inline-flex items-center gap-1.5 font-semibold text-foreground"
							>
								<Image
									src={logo.src}
									alt=""
									width={logo.width}
									height={20}
									className="h-5 w-auto rounded object-contain p-px"
									style={{ backgroundColor: paymentBrands[payment].color }}
								/>
								{logo.label}
							</span>
						);
					})}
				</p>
			)}

			<div
				className={cn(
					"mt-5 grid gap-2",
					hideDetailsLink ? "grid-cols-2" : "grid-cols-3",
				)}
			>
				<Button
					type="button"
					onClick={handleDownload}
					disabled={isDownloading}
					className="h-auto flex-col gap-1 py-2.5 text-xs"
				>
					{isDownloading ? (
						<Loader2 className="size-5 animate-spin" />
					) : (
						<DownloadIcon className="size-5" />
					)}
					Muat turun
				</Button>
				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<Button
							type="button"
							variant="outline"
							className="h-auto flex-col gap-1 py-2.5 text-xs"
						>
							<Share2 className="size-5" />
							Kongsi
						</Button>
					</DropdownMenuTrigger>
					<DropdownMenuContent align="center">
						<DropdownMenuItem className="gap-2" onClick={handleCopyQr}>
							<Copy className="size-4" />
							Salin QR
						</DropdownMenuItem>
						<DropdownMenuItem
							className="gap-2"
							onSelect={() => setShowEmbedDialog(true)}
						>
							<Code2 className="size-4" />
							Sematkan di laman web
						</DropdownMenuItem>
						<DropdownMenuSeparator />
						<DropdownMenuItem
							className="gap-2"
							onSelect={() =>
								shareToPlatform(
									{ category: normalizedCategory, name, slug: resolvedSlug },
									"WHATSAPP",
								)
							}
						>
							<Share
								data={{
									category: normalizedCategory,
									name,
									slug: resolvedSlug,
								}}
								platform="WHATSAPP"
							/>
						</DropdownMenuItem>
						<DropdownMenuItem
							className="gap-2"
							onSelect={() =>
								shareToPlatform(
									{ category: normalizedCategory, name, slug: resolvedSlug },
									"X",
								)
							}
						>
							<Share
								data={{
									category: normalizedCategory,
									name,
									slug: resolvedSlug,
								}}
								platform="X"
							/>
						</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
				{!hideDetailsLink && (
					<Button
						asChild
						variant="outline"
						className="h-auto flex-col gap-1 py-2.5 text-xs"
					>
						<Link href={href}>
							<Eye className="size-5" aria-hidden />
							Butiran
						</Link>
					</Button>
				)}
			</div>

			<div className="mt-2 flex flex-wrap items-center justify-center gap-x-1">
				<ReportQrButton institutionId={id} institutionName={name} />
				{!isAuthLoading && isAuthenticated && (
					<Button
						type="button"
						variant="ghost"
						size="sm"
						onClick={handleClaimClick}
						disabled={isCheckingClaim}
						className="gap-1.5 text-xs text-muted-foreground"
					>
						{isCheckingClaim ? (
							<Loader2 className="size-3.5 animate-spin" />
						) : (
							<User className="size-3.5" />
						)}
						Tuntut institusi ini
					</Button>
				)}
			</div>

			<ClaimModal
				open={showClaimModal}
				onOpenChange={setShowClaimModal}
				institutionId={id}
				institutionName={name}
			/>
			<EmbedDialog
				slug={resolvedSlug}
				name={displayName}
				open={showEmbedDialog}
				onOpenChange={setShowEmbedDialog}
			/>
		</div>
	);
}
