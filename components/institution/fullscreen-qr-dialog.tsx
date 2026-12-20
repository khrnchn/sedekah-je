"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Share2, X } from "lucide-react";
import { type RefObject, useRef } from "react";
import { toast } from "sonner";
import type { PaymentOption } from "@/app/types/institutions";
import { SaveQrImage } from "@/components/institution/save-qr-image";
import { Button } from "@/components/ui/button";
import { Dialog, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
	getInstitutionCategoryLabel,
	normalizeInstitutionCategory,
} from "@/lib/institution-categories";
import { downloadCanvas, renderQrCanvas, shareCanvas } from "@/lib/qr-image";
import { capitalizeWords, getBaseUrl, slugify } from "@/lib/utils";
import QrCodeDisplay from "./qr-code-display";

type Props = {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	openerRef: RefObject<HTMLButtonElement | null>;
	name: string;
	slug?: string;
	category: string;
	city: string;
	state: string;
	qrContent: string;
	supportedPayment?: PaymentOption[] | null;
	/**
	 * Shared layout id with the small QR that opens this dialog. Framer Motion
	 * uses it to expand the QR into place instead of fading a second copy in.
	 */
	qrLayoutId?: string;
};

const layoutTransition = {
	layout: { duration: 0.22, ease: "easeOut" as const },
};

/**
 * Larger, distraction-free QR for showing the code to another device or person.
 * The regular panel keeps the QR small enough to fit the directory layout.
 */
export function FullscreenQrDialog({
	open,
	onOpenChange,
	openerRef,
	name,
	slug,
	category,
	city,
	state,
	qrContent,
	supportedPayment,
	qrLayoutId,
}: Props) {
	const qrRef = useRef<HTMLDivElement>(null);
	const displayName = capitalizeWords(name);
	const normalizedCategory = normalizeInstitutionCategory(category);
	const categoryLabel = getInstitutionCategoryLabel(normalizedCategory);
	const resolvedSlug = slug ?? slugify(name);
	const reduceMotion = useReducedMotion();
	const sharedLayoutId = reduceMotion ? undefined : qrLayoutId;

	const handleShareImage = async () => {
		const toastId = toast.loading("Menyediakan imej QR...");
		try {
			const canvas = await renderQrCanvas({
				svg: qrRef.current?.querySelector("svg"),
				name: displayName,
				supportedPayment: supportedPayment ?? undefined,
			});
			const filename = `sedekahje-${resolvedSlug}.png`;
			const result = await shareCanvas({
				canvas,
				filename,
				title: `Kod QR ${displayName} — SedekahJe`,
				text: `Jom bersedekah! Kod QR untuk ${displayName}.\n\n${getBaseUrl()}/${normalizedCategory}/${resolvedSlug}`,
			});

			if (result === "shared") {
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

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogPrimitive.Portal forceMount>
				<AnimatePresence>
					{open && (
						<motion.div
							key="fullscreen-qr"
							layoutRoot
							className="pointer-events-none fixed inset-0 z-50 grid place-items-center p-0 sm:p-4"
						>
							<DialogPrimitive.Overlay forceMount asChild>
								<motion.div
									initial={{ opacity: 0 }}
									animate={{ opacity: 1 }}
									exit={{ opacity: 0 }}
									transition={{ duration: reduceMotion ? 0 : 0.2 }}
									className="absolute inset-0 bg-black/85 backdrop-blur-sm"
								/>
							</DialogPrimitive.Overlay>

							<DialogPrimitive.Content
								forceMount
								asChild
								onCloseAutoFocus={(event) => {
									// The opener is outside this Radix dialog tree.
									const opener = openerRef.current;
									if (!opener?.isConnected) return;
									event.preventDefault();
									opener.focus({ preventScroll: true });
								}}
							>
								<motion.div
									layoutScroll
									className="pointer-events-auto relative flex max-h-[100svh] w-full max-w-[min(100vw,38rem)] flex-col overflow-y-auto rounded-none border-0 bg-transparent p-0 shadow-none sm:rounded-2xl"
								>
									<DialogTitle className="sr-only">
										Kod QR {displayName}
									</DialogTitle>
									<DialogDescription className="sr-only">
										Kod QR besar untuk {displayName}. Imbas dengan aplikasi bank
										atau e-dompet.
									</DialogDescription>

									<DialogPrimitive.Close asChild>
										<motion.button
											type="button"
											initial={{ opacity: 0 }}
											animate={{ opacity: 1 }}
											exit={{ opacity: 0 }}
											transition={{ duration: reduceMotion ? 0 : 0.18 }}
											className="absolute right-3 top-3 z-10 inline-flex size-9 items-center justify-center rounded-full bg-background/85 text-foreground/75 shadow-sm backdrop-blur transition-colors hover:bg-background hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:right-5 sm:top-5"
										>
											<X className="size-4" aria-hidden />
											<span className="sr-only">Tutup</span>
										</motion.button>
									</DialogPrimitive.Close>

									<div className="relative rounded-2xl p-3 sm:p-6">
										{/* Fades in behind the QR while the shared element expands. */}
										<motion.div
											aria-hidden
											initial={{ opacity: 0 }}
											animate={{ opacity: 1 }}
											exit={{ opacity: 0 }}
											transition={{ duration: reduceMotion ? 0 : 0.2 }}
											className="absolute inset-0 rounded-2xl border border-border bg-card shadow-2xl"
										/>

										<div className="relative">
											<motion.div
												initial={{ opacity: 0, y: -4 }}
												animate={{ opacity: 1, y: 0 }}
												exit={{ opacity: 0 }}
												transition={{
													duration: reduceMotion ? 0 : 0.18,
													delay: reduceMotion ? 0 : 0.08,
												}}
												className="pr-8 text-center"
											>
												<p className="text-balance text-lg font-bold leading-tight tracking-[-0.02em] text-foreground">
													{displayName}
												</p>
												<p className="mt-1 text-xs text-muted-foreground">
													{categoryLabel} · {capitalizeWords(city)},{" "}
													{capitalizeWords(state)}
												</p>
											</motion.div>

											<motion.div
												ref={qrRef}
												layoutId={sharedLayoutId}
												transition={layoutTransition}
												className="mx-auto mt-4 w-full"
											>
												<QrCodeDisplay
													decorative
													fluid
													name={displayName}
													qrContent={qrContent}
													supportedPayment={supportedPayment ?? undefined}
													className="rounded-xl shadow-[0_12px_32px_-16px_rgb(0_0_0/0.45)]"
												/>
											</motion.div>

											<motion.p
												initial={{ opacity: 0 }}
												animate={{ opacity: 1 }}
												exit={{ opacity: 0 }}
												transition={{
													duration: reduceMotion ? 0 : 0.18,
													delay: reduceMotion ? 0 : 0.08,
												}}
												className="mt-4 text-center text-xs text-muted-foreground"
											>
												Imbas dengan aplikasi bank atau e-dompet.
											</motion.p>

											<motion.div
												initial={{ opacity: 0 }}
												animate={{ opacity: 1 }}
												exit={{ opacity: 0 }}
												transition={{
													duration: reduceMotion ? 0 : 0.18,
													delay: reduceMotion ? 0 : 0.08,
												}}
												className="mt-4 flex flex-wrap justify-center gap-2"
											>
												<SaveQrImage
													qrRef={qrRef}
													name={displayName}
													slug={resolvedSlug}
													qrContent={qrContent}
													supportedPayment={supportedPayment}
													className="h-9 gap-2 px-3"
												/>
												<Button
													type="button"
													variant="outline"
													size="sm"
													onClick={handleShareImage}
													className="gap-2"
												>
													<Share2 className="size-4" aria-hidden />
													Kongsi imej QR
												</Button>
											</motion.div>
										</div>
									</div>
								</motion.div>
							</DialogPrimitive.Content>
						</motion.div>
					)}
				</AnimatePresence>
			</DialogPrimitive.Portal>
		</Dialog>
	);
}
