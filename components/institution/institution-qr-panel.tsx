"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
	Code2,
	Copy,
	DownloadIcon,
	Eye,
	Loader2,
	Maximize2,
	Share2,
	User,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import posthog from "posthog-js";
import { type MouseEvent, type ReactNode, useRef, useState } from "react";
import { toast } from "sonner";
import type { Institution } from "@/app/types/institutions";
import { SaveQrImage } from "@/components/institution/save-qr-image";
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
	shareCanvas,
} from "@/lib/qr-image";
import { capitalizeWords, cn, getBaseUrl, slugify } from "@/lib/utils";
import { ClaimModal } from "./claim-modal";
import { EmbedDialog } from "./embed-dialog";
import { FullscreenQrDialog } from "./fullscreen-qr-dialog";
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

const qrLayoutTransition = {
	layout: { duration: 0.22, ease: "easeOut" as const },
};

type Props = {
	institution: Institution;
	/** Heading level differs: the desktop pane sits under the page h1, the sheet is its own dialog. */
	titleAs?: "h1" | "h2" | "h3";
	/** Hide the "Butiran" action when already on the institution page. */
	hideDetailsLink?: boolean;
	/** Month the QR was approved ("2026-03"), shown under the location. */
	approvedMonth?: string | null;
	/** Render the full-screen QR above this panel (for example, over a mobile sheet). */
	onRequestFullscreen?: (opener: HTMLButtonElement) => void;
	/**
	 * Shared layout id between this panel's QR and the full-screen QR. Set it
	 * when the dialog lives outside this panel (the mobile sheet), otherwise the
	 * panel generates one per institution.
	 */
	qrLayoutId?: string;
	className?: string;
	/** Extra actions below the main buttons; the report and claim links become a footer. */
	children?: ReactNode;
};

export function InstitutionQrPanel({
	institution,
	titleAs: Title = "h2",
	hideDetailsLink = false,
	approvedMonth,
	onRequestFullscreen,
	qrLayoutId,
	className,
	children,
}: Props) {
	const { id, name, slug, category, city, state, qrImage, qrContent } =
		institution;
	const supportedPayment = institution.supportedPayment ?? [];
	const qrRef = useRef<HTMLDivElement>(null);
	const fullscreenOpenerRef = useRef<HTMLButtonElement>(null);
	const [isDownloading, setIsDownloading] = useState(false);
	const [isCheckingClaim, setIsCheckingClaim] = useState(false);
	const [showClaimModal, setShowClaimModal] = useState(false);
	const [showEmbedDialog, setShowEmbedDialog] = useState(false);
	const [showFullscreenQr, setShowFullscreenQr] = useState(false);
	const { isAuthenticated, isLoading: isAuthLoading } = useAuth();

	const displayName = capitalizeWords(name);
	const resolvedSlug = slug ?? slugify(name);
	const normalizedCategory = normalizeInstitutionCategory(category);
	const href = `/${normalizedCategory}/${resolvedSlug}`;
	const reduceMotion = useReducedMotion();
	const resolvedQrLayoutId = qrLayoutId ?? `institution-qr-${id}`;
	const sharedQrLayoutId = reduceMotion ? undefined : resolvedQrLayoutId;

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
			posthog.capture("qr_code_downloaded", {
				institution_slug: resolvedSlug,
				category: normalizedCategory,
			});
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
			posthog.capture("qr_code_copied", {
				institution_slug: resolvedSlug,
				category: normalizedCategory,
			});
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

	const handleShareImage = async () => {
		const toastId = toast.loading("Menyediakan imej QR...");
		try {
			const canvas = await getQrCanvas();
			const filename = `sedekahje-${resolvedSlug}.png`;
			const result = await shareCanvas({
				canvas,
				filename,
				title: `Kod QR ${displayName} — SedekahJe`,
				text: `Jom bersedekah! Kod QR untuk ${displayName}.\n\n${getBaseUrl()}/${normalizedCategory}/${resolvedSlug}`,
			});

			if (result === "shared") {
				posthog.capture("qr_image_shared", {
					institution_slug: resolvedSlug,
					category: normalizedCategory,
				});
				toast.success("Imej QR dikongsi.", { id: toastId });
			} else if (result === "unsupported") {
				downloadCanvas(canvas, filename);
				toast.success("Imej QR dimuat turun. Kongsi melalui galeri anda.", {
					id: toastId,
				});
			} else {
				toast.dismiss(toastId);
			}
		} catch (error) {
			console.error("Share QR error:", error);
			toast.error("Gagal berkongsi imej QR. Cuba lagi.", { id: toastId });
		}
	};

	const handleFullscreenOpen = (event: MouseEvent<HTMLButtonElement>) => {
		if (onRequestFullscreen) {
			onRequestFullscreen(event.currentTarget);
		} else {
			fullscreenOpenerRef.current = event.currentTarget;
			setShowFullscreenQr(true);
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
						id,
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
			{approvedMonth && (
				<p className="mt-1 text-xs text-muted-foreground">
					QR diluluskan penyemak{" "}
					{new Intl.DateTimeFormat("ms-MY", {
						month: "long",
						year: "numeric",
						timeZone: "UTC",
					}).format(Date.parse(approvedMonth + "-01"))}
				</p>
			)}

			<motion.div
				ref={qrRef}
				layoutId={sharedQrLayoutId}
				transition={qrLayoutTransition}
				className="mx-auto mt-4 w-full max-w-[300px]"
			>
				{qrContent ? (
					<QrCodeDisplay
						decorative
						fluid
						name={displayName}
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
			</motion.div>

			{qrContent && (
				<div className="mt-2 flex justify-center">
					<Button
						type="button"
						variant="ghost"
						size="sm"
						onClick={handleFullscreenOpen}
						className="h-8 gap-1.5 text-xs text-muted-foreground"
					>
						<Maximize2 className="size-3.5" aria-hidden />
						Besarkan QR
					</Button>
				</div>
			)}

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
				<SaveQrImage
					qrRef={qrRef}
					name={displayName}
					slug={resolvedSlug}
					qrContent={qrContent}
					qrImage={qrImage}
					supportedPayment={supportedPayment}
					primary
					className="h-auto flex-col gap-1 px-1 py-2.5 text-xs"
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
				</SaveQrImage>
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
							onSelect={() => void handleShareImage()}
						>
							<Share2 className="size-4" />
							Kongsi imej QR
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
							onSelect={() => {
								posthog.capture("institution_link_shared", {
									platform: "whatsapp",
									institution_slug: resolvedSlug,
									category: normalizedCategory,
								});
								shareToPlatform(
									{ category: normalizedCategory, name, slug: resolvedSlug },
									"WHATSAPP",
								);
							}}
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
							onSelect={() => {
								posthog.capture("institution_link_shared", {
									platform: "x",
									institution_slug: resolvedSlug,
									category: normalizedCategory,
								});
								shareToPlatform(
									{ category: normalizedCategory, name, slug: resolvedSlug },
									"X",
								);
							}}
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

			{children}

			<div
				className={cn(
					"flex flex-wrap items-center justify-center gap-x-1",
					children ? "mt-5 border-t border-border pt-3" : "mt-2",
				)}
			>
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
			{qrContent && !onRequestFullscreen && (
				<FullscreenQrDialog
					open={showFullscreenQr}
					onOpenChange={setShowFullscreenQr}
					openerRef={fullscreenOpenerRef}
					name={name}
					slug={resolvedSlug}
					category={category}
					city={city}
					state={state}
					qrContent={qrContent}
					supportedPayment={supportedPayment}
					qrLayoutId={resolvedQrLayoutId}
				/>
			)}
		</div>
	);
}
