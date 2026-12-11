"use client";

import { AlertTriangle, Loader2, ScanQrCode } from "lucide-react";
import NextImage from "next/image";
import { useRouter } from "next/navigation";
import { type RefObject, useState } from "react";
import { toast } from "sonner";
import QrCodeDisplay from "@/components/institution/qr-code-display";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { supportedPayments } from "@/lib/institution-constants";
import { decodeQrFromImageBlob } from "@/lib/qr-decode-browser";
import type { ReviewFormHandle } from "./institution-review-form";
import QrImageToolbar from "./qr-image-toolbar";
import QrReplacementUpload from "./qr-replacement-upload";

type Props = {
	institutionId: number;
	qrContent: string | null;
	qrImage: string | null;
	supportedPayment: (typeof supportedPayments)[number][] | null;
	formRef: RefObject<ReviewFormHandle | null>;
};

export default function QrPanel({
	institutionId,
	qrContent,
	qrImage,
	supportedPayment,
	formRef,
}: Props) {
	const router = useRouter();
	const [isExtractingQr, setIsExtractingQr] = useState(false);

	/** Re-extract from the stored original so an admin can fix a wrong value. */
	const handleExtractQrFromOriginalImage = async () => {
		if (!qrImage) {
			toast.error("No original QR image found");
			return;
		}

		setIsExtractingQr(true);
		try {
			const response = await fetch(qrImage);
			if (!response.ok) {
				throw new Error(`Image fetch failed with status ${response.status}`);
			}

			const extractedQrContent = await decodeQrFromImageBlob(
				await response.blob(),
			);
			if (!extractedQrContent) {
				throw new Error("No QR content extracted");
			}

			formRef.current?.setQrContent(extractedQrContent);
			toast.success("QR content extracted and filled into form");
		} catch (error) {
			console.warn("QR extraction from original image failed:", error);
			toast.error(
				"Could not extract QR content. The image may be blurry or low quality, try entering manually or uploading a clearer image.",
			);
		} finally {
			setIsExtractingQr(false);
		}
	};

	return (
		<Card className="sticky top-4">
			<CardHeader className="p-5 pb-4">
				<CardTitle className="flex items-center gap-2 text-base font-semibold">
					<ScanQrCode className="h-4 w-4 text-muted-foreground" />
					DuitNow QR
				</CardTitle>
			</CardHeader>
			<CardContent className="flex flex-col items-center gap-4 p-5 pt-0">
				{qrContent ? (
					<>
						<div className="flex w-full justify-center">
							<QrCodeDisplay
								qrContent={qrContent}
								supportedPayment={supportedPayment ?? []}
								size={280}
							/>
						</div>
						<p className="text-center text-sm text-muted-foreground">
							Scan to verify recipient name
						</p>
						<div className="w-full space-y-1.5">
							<div className="text-xs font-medium text-muted-foreground">
								QR content
							</div>
							<div className="break-all rounded-md border bg-muted p-3 font-mono text-xs">
								{qrContent}
							</div>
						</div>

						{qrImage && (
							<div className="w-full space-y-2 border-t pt-4">
								<div className="text-xs font-medium text-muted-foreground">
									Original upload
								</div>
								<div className="flex justify-center">
									<NextImage
										src={qrImage}
										alt="Original QR Code Upload"
										width={200}
										height={200}
										className="rounded-md border"
									/>
								</div>
								<QrImageToolbar imageUrl={qrImage} />
							</div>
						)}
					</>
				) : (
					<div className="flex w-full flex-col items-center gap-4">
						<div className="flex w-full items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
							<AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
							<span>
								Could not decode this QR automatically. Inspect the image with
								the tools below and enter the content manually, or upload a
								replacement.
							</span>
						</div>
						<div className="flex justify-center">
							<NextImage
								src={qrImage ?? "/placeholder.svg"}
								alt="QR Code"
								width={280}
								height={280}
								className="rounded-md border"
							/>
						</div>
						<Button
							type="button"
							variant="outline"
							className="w-full"
							disabled={isExtractingQr || !qrImage}
							onClick={handleExtractQrFromOriginalImage}
						>
							{isExtractingQr ? (
								<>
									<Loader2 className="mr-2 h-4 w-4 animate-spin" />
									Extracting QR...
								</>
							) : (
								<>
									<ScanQrCode className="mr-2 h-4 w-4" />
									Extract from image
								</>
							)}
						</Button>
						<QrImageToolbar imageUrl={qrImage || ""} />

						<div className="w-full border-t pt-4">
							<QrReplacementUpload
								institutionId={institutionId}
								onSuccess={() => router.refresh()}
							/>
						</div>
					</div>
				)}
			</CardContent>
		</Card>
	);
}
