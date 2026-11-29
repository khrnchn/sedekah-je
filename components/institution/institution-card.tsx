"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
	Code2,
	DownloadIcon,
	Eye,
	Loader2,
	MapPin,
	Share2,
	User,
	X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { forwardRef, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { Institution } from "@/app/types/institutions";
import Share, { shareToPlatform } from "@/components/share";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
	Dialog,
	DialogClose,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogPortal,
	DialogTitle,
} from "@/components/ui/dialog";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/use-auth";
import { getClaimEligibility } from "@/lib/features/claim-institution/actions";
import {
	getInstitutionCategoryIcon,
	getInstitutionCategoryIconDimensions,
	getInstitutionCategoryLabel,
	normalizeInstitutionCategory,
} from "@/lib/institution-categories";
import {
	copyCanvasToClipboard,
	downloadCanvas,
	renderQrCanvas,
} from "@/lib/qr-image";
import { capitalizeWords, cn, slugify } from "@/lib/utils";
import { ClaimModal } from "./claim-modal";
import { EmbedDialog } from "./embed-dialog";
import QrCodeDisplay from "./qr-code-display";

const formatDistance = (distanceInMeter?: number): string | null => {
	if (!distanceInMeter) return null;

	if (distanceInMeter >= 1000) {
		return `${(distanceInMeter / 1000).toFixed(1)} km`;
	}

	return `${Math.round(distanceInMeter)} m`;
};

const InstitutionCard = forwardRef<
	HTMLDivElement,
	Institution & { isClosest?: boolean; distanceToCurrentUserInMeter?: number }
>(
	(
		{
			id,
			name,
			slug,
			state,
			city,
			qrImage,
			qrContent,
			supportedPayment,
			category,
			isClosest,
			distanceToCurrentUserInMeter,
		},
		ref,
	) => {
		const [active, setActive] = useState(false);
		const reduceMotion = useReducedMotion();
		const qrLayoutId = reduceMotion ? undefined : `image-${name}-${id}`;
		const [hasMounted, setHasMounted] = useState(false);
		const [isDownloading, setIsDownloading] = useState(false);
		const [downloadStage, setDownloadStage] = useState<string>("");
		const [showClaimModal, setShowClaimModal] = useState(false);
		const [isCheckingClaim, setIsCheckingClaim] = useState(false);
		const [showEmbedDialog, setShowEmbedDialog] = useState(false);
		const printRef = useRef<HTMLButtonElement>(null);

		const { isAuthenticated, isLoading } = useAuth();

		const capitalizedName = capitalizeWords(name);
		const capitalizedState = capitalizeWords(state);
		const capitalizedCity = capitalizeWords(city);
		const formattedDistance = formatDistance(distanceToCurrentUserInMeter);

		// submitClaimRequest enforces which institutions are claimable.
		const canClaim = hasMounted && !isLoading && isAuthenticated;

		const handleClaimClick = async () => {
			setIsCheckingClaim(true);
			try {
				const { status } = await getClaimEligibility(id);
				if (status === "claimable") {
					setShowClaimModal(true);
				} else if (status === "pending") {
					toast.info(
						"Anda sudah mempunyai permohonan tuntutan yang belum selesai untuk institusi ini.",
					);
				} else if (status === "owned") {
					toast.info("Institusi ini sudah dituntut.");
				} else {
					toast.error("Sila log masuk untuk menuntut institusi ini.");
				}
			} catch {
				toast.error("Gagal menyemak status tuntutan. Cuba lagi.");
			} finally {
				setIsCheckingClaim(false);
			}
		};

		const resolvedSlug = slug ?? slugify(name);
		const normalizedCategory = normalizeInstitutionCategory(category);
		const categoryIconDimensions =
			getInstitutionCategoryIconDimensions(normalizedCategory);
		const href = `/${normalizedCategory}/${resolvedSlug}`;

		useEffect(() => {
			setHasMounted(true);
		}, []);

		const getQrCanvas = () =>
			renderQrCanvas({
				svg: qrContent ? printRef.current?.querySelector("svg") : null,
				qrImage,
				name: capitalizedName,
				supportedPayment,
			});

		const handleCopyQr = async () => {
			const toastId = toast.loading("Menyalin kod QR...");
			try {
				await copyCanvasToClipboard(await getQrCanvas());
				toast.success("Berjaya menyalin kod QR ke papan klip.", {
					id: toastId,
				});
			} catch (error) {
				console.error("Copy QR error:", error);
				toast.error(
					"Gagal menyalin kod QR. Muat turun imej sebagai alternatif.",
					{ id: toastId },
				);
			}
		};

		const handleDownload = async () => {
			setIsDownloading(true);
			setDownloadStage("Menyediakan kod QR...");
			try {
				const canvas = await getQrCanvas();
				setDownloadStage("Menyediakan fail untuk dimuat turun...");
				downloadCanvas(canvas, `sedekahje-${resolvedSlug}.png`);
				toast.success("Berjaya memuat turun kod QR.");
			} catch (error) {
				console.error("Download error:", error);
				toast.error("Gagal memuat turun kod QR. Cuba lagi.");
			} finally {
				setIsDownloading(false);
				setDownloadStage("");
			}
		};

		return (
			<>
				{/* Loading Overlay for Mobile */}
				<AnimatePresence>
					{isDownloading && (
						<motion.div
							initial={{ opacity: 0 }}
							animate={{ opacity: 1 }}
							exit={{ opacity: 0 }}
							className="fixed inset-0 z-50 flex h-full w-full flex-col items-center justify-center bg-foreground/50"
						>
							<div className="flex w-full max-w-xs flex-col items-center gap-4 rounded-lg border bg-card p-6 shadow-lg">
								<div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
								<p className="text-center font-medium">
									Memuat turun kod QR...
								</p>
								<p className="text-center text-sm text-muted-foreground">
									{downloadStage || "Sila tunggu sebentar"}
								</p>
							</div>
						</motion.div>
					)}
				</AnimatePresence>

				<Dialog open={active} onOpenChange={setActive}>
					{/* Motion owns removal of the whole portal subtree, including scroll lock. */}
					<DialogPortal forceMount>
						<AnimatePresence>
							{active && (
								<motion.div
									key="qr-preview"
									layoutRoot
									className="pointer-events-none fixed inset-0 z-50 grid place-items-center p-2 sm:p-4"
								>
									<DialogPrimitive.Overlay forceMount asChild>
										<motion.div
											initial={{ opacity: 0 }}
											animate={{ opacity: 1 }}
											exit={{ opacity: 0 }}
											transition={{ duration: 0.2 }}
											className="absolute inset-0 bg-black/80"
										/>
									</DialogPrimitive.Overlay>
									<DialogPrimitive.Content
										forceMount
										asChild
										onCloseAutoFocus={(event) => {
											event.preventDefault();
											printRef.current?.focus({ preventScroll: true });
										}}
									>
										<motion.div
											layoutScroll
											initial={{ opacity: 0 }}
											animate={{ opacity: 1 }}
											exit={{ opacity: 0 }}
											transition={{ duration: 0.2 }}
											className="pointer-events-auto relative flex max-h-full w-full max-w-[460px] flex-col gap-4 overflow-y-auto rounded-xl border bg-background p-4 shadow-lg data-[state=closed]:overflow-visible sm:p-6"
										>
											<DialogClose className="absolute right-2 top-2 flex h-12 w-12 items-center justify-center rounded-md opacity-70 transition-opacity hover:bg-accent hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:right-3 sm:top-3">
												<X className="h-4 w-4" aria-hidden="true" />
												<span className="sr-only">Tutup</span>
											</DialogClose>

											<DialogHeader className="pr-10 text-left">
												<DialogTitle>Kod QR {capitalizedName}</DialogTitle>
												<DialogDescription>
													{capitalizedCity}, {capitalizedState}
												</DialogDescription>
											</DialogHeader>

											<motion.div
												layoutId={qrLayoutId}
												transition={{
													layout: { duration: 0.22, ease: "easeOut" },
												}}
												className="flex items-center justify-center rounded-lg border bg-muted/40 p-3"
											>
												{qrContent ? (
													<QrCodeDisplay
														qrContent={qrContent}
														supportedPayment={supportedPayment}
														size={300}
														disabled
														tabIndex={-1}
														aria-hidden="true"
														className="cursor-default"
													/>
												) : (
													<Image
														priority
														width={300}
														height={300}
														src={qrImage}
														alt={`Kod QR untuk ${capitalizedName}`}
														className="aspect-square w-full max-w-[300px] rounded-xl object-cover object-top"
													/>
												)}
											</motion.div>

											<DialogFooter className="grid grid-cols-2 gap-2 sm:grid-cols-2 sm:space-x-0">
												<Button
													type="button"
													disabled={isDownloading}
													onClick={handleDownload}
													className="h-11 gap-2"
												>
													{isDownloading ? (
														<div className="h-5 w-5 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
													) : (
														<DownloadIcon className="h-5 w-5" />
													)}
													Muat turun QR
												</Button>
												<DropdownMenu>
													<DropdownMenuTrigger asChild>
														<Button
															type="button"
															variant="outline"
															disabled={isDownloading}
															className="h-11 gap-2"
														>
															<Share2 className="h-5 w-5" />
															Kongsi
														</Button>
													</DropdownMenuTrigger>
													<DropdownMenuContent className="animate-in fade-in zoom-in-95">
														<DropdownMenuItem onClick={handleCopyQr}>
															Salin QR
														</DropdownMenuItem>
														<DropdownMenuSeparator />
														<DropdownMenuItem
															className="gap-2"
															onSelect={() =>
																shareToPlatform({ category, name }, "WHATSAPP")
															}
														>
															<Share
																data={{ category, name }}
																platform="WHATSAPP"
															/>
														</DropdownMenuItem>
														<DropdownMenuItem
															className="gap-2"
															onSelect={() =>
																shareToPlatform({ category, name }, "X")
															}
														>
															<Share data={{ category, name }} platform="X" />
														</DropdownMenuItem>
													</DropdownMenuContent>
												</DropdownMenu>
											</DialogFooter>
										</motion.div>
									</DialogPrimitive.Content>
								</motion.div>
							)}
						</AnimatePresence>
					</DialogPortal>
				</Dialog>

				<TooltipProvider>
					<motion.div
						ref={ref}
						layoutId={`card-${name}-${id}`}
						className="h-full"
					>
						<Card
							data-cat={normalizedCategory}
							className={cn(
								"relative h-full border shadow-[0_1px_2px_oklch(var(--foreground)/0.03)] transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-[0_4px_12px_oklch(var(--foreground)/0.05)]",
								isClosest
									? "border-primary/35 ring-1 ring-primary/10"
									: "border-border/22 hover:border-primary/18",
							)}
						>
							<CardContent className="flex h-full flex-col items-center gap-3 p-4">
								{canClaim && (
									<div className="absolute top-2 right-2 z-10">
										<Tooltip>
											<TooltipTrigger asChild>
												<Button
													size="sm"
													variant="ghost"
													className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:bg-primary/10 hover:text-primary transition-colors duration-200 ease-out"
													disabled={isCheckingClaim}
													onClick={(e) => {
														e.stopPropagation();
														handleClaimClick();
													}}
												>
													{isCheckingClaim ? (
														<Loader2 className="h-3.5 w-3.5 animate-spin" />
													) : (
														<User className="h-3.5 w-3.5" />
													)}
													Tuntut
												</Button>
											</TooltipTrigger>
											<TooltipContent side="top">
												<p>Tuntut sebagai milik anda</p>
											</TooltipContent>
										</Tooltip>
									</div>
								)}
								{isClosest && (
									<div className="absolute top-0 left-1/2 z-10 inline-flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 rounded-full border border-primary/20 bg-card px-2.5 py-1 text-xs text-primary shadow-sm">
										<MapPin className="h-3.5 w-3.5" aria-hidden="true" />
										<span className="font-medium">Terdekat</span>
										{formattedDistance && (
											<span className="font-semibold tabular-nums">
												{formattedDistance}
											</span>
										)}
									</div>
								)}
								<div
									className={cn(
										"mb-2 flex w-full flex-col items-center gap-1 px-2 py-1",
										isClosest && "pt-2",
									)}
								>
									<motion.div>
										<Image
											src={getInstitutionCategoryIcon(category)}
											alt=""
											width={categoryIconDimensions.width}
											height={categoryIconDimensions.height}
											unoptimized
											aria-hidden="true"
											style={{ height: "auto", width: "50px" }}
										/>
									</motion.div>
									<Tooltip>
										<TooltipTrigger asChild>
											<motion.h3
												layoutId={`title-${name}-${id}`}
												className="w-full truncate text-center text-base font-semibold text-foreground"
											>
												{capitalizedName}
											</motion.h3>
										</TooltipTrigger>
										<TooltipContent>
											<p>{capitalizedName}</p>
										</TooltipContent>
									</Tooltip>
									<motion.p
										layoutId={`location-${city}-${state}-${id}`}
										className="w-full truncate text-center text-sm font-medium text-muted-foreground"
									>
										{capitalizedCity}, {capitalizedState}
									</motion.p>
									<span
										data-cat={normalizedCategory}
										className="mt-0.5 inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium"
										style={{
											borderColor:
												"color-mix(in oklch, var(--cat-ring) 55%, transparent)",
											backgroundColor:
												"color-mix(in oklch, var(--cat-surface) 76%, oklch(var(--card)))",
											color: "var(--cat-text)",
										}}
									>
										{getInstitutionCategoryLabel(category)}
									</span>
								</div>
								<motion.div
									layoutId={qrLayoutId}
									transition={{ layout: { duration: 0.22, ease: "easeOut" } }}
									className="flex flex-col items-center gap-2 rounded-lg bg-muted/25 p-2.5 shadow-none"
								>
									{qrContent ? (
										<div className="flex aspect-square w-40 items-center justify-center">
											<QrCodeDisplay
												qrContent={qrContent}
												supportedPayment={supportedPayment}
												ref={printRef}
												name={name}
												aria-label={`Perbesarkan kod QR untuk ${capitalizedName}`}
												onClick={(e) => {
													e.stopPropagation();
													setActive(true);
												}}
											/>
										</div>
									) : (
										<button
											ref={printRef}
											type="button"
											className="block aspect-square w-40 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
											aria-label={`Perbesarkan kod QR untuk ${capitalizedName}`}
											onClick={(e) => {
												e.stopPropagation();
												setActive(true);
											}}
										>
											<Image
												src={qrImage}
												alt={`Kod QR untuk ${capitalizedName}`}
												width={160}
												height={160}
												className="h-full w-full rounded-md object-cover"
											/>
										</button>
									)}
									<p className="text-xs font-medium text-muted-foreground">
										Tekan QR untuk besarkan
									</p>
								</motion.div>
								<div className="mt-auto flex w-full justify-center gap-1.5">
									{/* Download Button */}
									<Tooltip>
										<TooltipTrigger asChild>
											<Button
												size="sm"
												variant="ghost"
												className="h-11 gap-1.5 px-2.5 hover:bg-primary/10 hover:text-primary transition-colors duration-200 ease-out"
												disabled={isDownloading}
												aria-label={`Muat turun kod QR untuk ${capitalizedName}`}
												onClick={(e) => {
													e.stopPropagation();
													void handleDownload();
												}}
											>
												{isDownloading ? (
													<div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
												) : (
													<DownloadIcon className="h-5 w-5" />
												)}
												<span className="text-xs font-medium">Muat turun</span>
											</Button>
										</TooltipTrigger>
										<TooltipContent side="top">
											<p>
												{isDownloading
													? "Sedang memuat turun..."
													: "Muat turun kod QR"}
											</p>
										</TooltipContent>
									</Tooltip>

									{/* Share Button with Dropdown */}
									<DropdownMenu>
										<DropdownMenuTrigger asChild>
											<Button
												size="sm"
												variant="ghost"
												className="h-11 gap-1.5 px-2.5 hover:bg-primary/10 hover:text-primary transition-colors duration-200 ease-out"
												disabled={isDownloading}
												aria-label={`Kongsi ${capitalizedName}`}
											>
												<Share2 className="h-5 w-5" />
												<span className="text-xs font-medium">Kongsi</span>
											</Button>
										</DropdownMenuTrigger>
										<DropdownMenuContent
											onClick={(e) => e.stopPropagation()}
											className="animate-in fade-in zoom-in-95"
										>
											<DropdownMenuItem onClick={handleCopyQr}>
												Salin QR
											</DropdownMenuItem>
											<DropdownMenuItem
												className="gap-2"
												onSelect={() => setShowEmbedDialog(true)}
											>
												<Code2 className="h-5 w-5" />
												<span>Sematkan di laman web</span>
											</DropdownMenuItem>
											<DropdownMenuSeparator />
											<DropdownMenuItem
												className="gap-2"
												onSelect={() =>
													shareToPlatform({ category, name }, "WHATSAPP")
												}
											>
												<Share data={{ category, name }} platform="WHATSAPP" />
											</DropdownMenuItem>
											<DropdownMenuItem
												className="gap-2"
												onSelect={() =>
													shareToPlatform({ category, name }, "X")
												}
											>
												<Share data={{ category, name }} platform="X" />
											</DropdownMenuItem>
										</DropdownMenuContent>
									</DropdownMenu>
									<Button
										asChild
										size="sm"
										variant="ghost"
										className="h-11 gap-1.5 px-2.5 transition-colors duration-200 ease-out hover:bg-primary/10 hover:text-primary"
									>
										<Link href={href} aria-label={`Butiran ${capitalizedName}`}>
											<Eye className="h-5 w-5" aria-hidden="true" />
											<span className="text-xs font-medium">Butiran</span>
										</Link>
									</Button>
								</div>
							</CardContent>
						</Card>
					</motion.div>
				</TooltipProvider>

				{/* Claim Modal */}
				<ClaimModal
					open={showClaimModal}
					onOpenChange={setShowClaimModal}
					institutionId={id}
					institutionName={name}
				/>

				{/* Embed Dialog */}
				<EmbedDialog
					slug={resolvedSlug}
					name={capitalizedName}
					open={showEmbedDialog}
					onOpenChange={setShowEmbedDialog}
				/>
			</>
		);
	},
);

InstitutionCard.displayName = "InstitutionCard";

export default InstitutionCard;
