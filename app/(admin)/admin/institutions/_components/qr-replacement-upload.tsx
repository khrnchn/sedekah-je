"use client";

import { Loader2, Upload } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { type ClipboardEvent, type RefObject, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
	previewQrReplacement,
	saveQrReplacement,
} from "../_lib/upload-qr-replacement";
import type { ReviewFormHandle } from "./institution-review-form";

type Props = {
	institutionId: number;
	currentContent: string | null;
	formRef: RefObject<ReviewFormHandle | null>;
	disabled: boolean;
};

export default function QrReplacementUpload({
	institutionId,
	currentContent,
	formRef,
	disabled,
}: Props) {
	const [open, setOpen] = useState(false);
	const inputRef = useRef<HTMLInputElement>(null);
	const [busy, setBusy] = useState<"reading" | "saving" | null>(null);
	const [candidate, setCandidate] = useState<{
		data: FormData;
		content: string;
		version: string;
	} | null>(null);
	const [verified, setVerified] = useState(false);
	const [error, setError] = useState("");

	function reset() {
		setCandidate(null);
		setVerified(false);
		setError("");
	}

	async function selectImage(file?: File) {
		reset();
		if (!file) return;
		if (file.size > 4 * 1024 * 1024) {
			setError("Choose an image up to 4 MB.");
			return;
		}
		const data = new FormData();
		data.set("qrImage", file);
		const version = formRef.current?.getVersion();
		if (!version) {
			setError("Reload the page before replacing the QR.");
			return;
		}
		setBusy("reading");
		try {
			const result = await previewQrReplacement(data);
			if (result.qrContent)
				setCandidate({ data, content: result.qrContent, version });
			else setError(result.error ?? "Could not read this QR.");
		} catch {
			setError("Could not check the image. Please try again.");
		} finally {
			setBusy(null);
		}
	}

	function pasteImage(event: ClipboardEvent<HTMLDivElement>) {
		const input = inputRef.current;
		if (!input || busy) return;
		const image = Array.from(event.clipboardData.items)
			.find((item) => item.type.startsWith("image/"))
			?.getAsFile();
		if (!image) return;

		event.preventDefault();
		const transfer = new DataTransfer();
		transfer.items.add(image);
		input.files = transfer.files;
		void selectImage(image);
	}

	async function save() {
		if (!candidate || !verified || busy) return;
		setBusy("saving");
		setError("");
		try {
			const result = await saveQrReplacement(
				institutionId,
				candidate.data,
				candidate.content,
				candidate.version,
			);
			if (!result.qrContent) {
				setError(result.error ?? "Could not save the QR.");
				return;
			}
			// A later form save must not restore the previous payload.
			formRef.current?.setQrContent(result.qrContent);
			toast.success("QR code replaced");
			setOpen(false);
			reset();
		} catch {
			setError("Could not confirm the save. Reload to check the current QR.");
		} finally {
			setBusy(null);
		}
	}

	return (
		<Dialog
			open={open}
			onOpenChange={(next) => {
				if (busy) return;
				reset();
				setOpen(next);
			}}
		>
			<DialogTrigger asChild>
				<Button
					type="button"
					variant="outline"
					className="w-full"
					disabled={disabled}
				>
					<Upload className="mr-2 h-4 w-4" />
					Replace QR code
				</Button>
			</DialogTrigger>
			<DialogContent
				className="max-h-[90dvh] grid-cols-1 overflow-y-auto"
				onPaste={pasteImage}
			>
				<DialogHeader>
					<DialogTitle>Replace QR code</DialogTitle>
					<DialogDescription>
						Choose a file or paste an image here with ⌘V or Ctrl+V. Saving
						replaces the image and QR content together. Payment methods stay the
						same.
					</DialogDescription>
				</DialogHeader>
				<div className="space-y-2">
					<Label htmlFor="qr-replacement">
						New image (JPG, PNG or WebP, up to 4 MB)
					</Label>
					<Input
						ref={inputRef}
						id="qr-replacement"
						type="file"
						accept="image/jpeg,image/png,image/webp"
						disabled={!!busy}
						onChange={(event) => void selectImage(event.target.files?.[0])}
					/>
				</div>
				{busy === "reading" && (
					<output className="flex items-center gap-2 text-sm">
						<Loader2 className="h-4 w-4 animate-spin" />
						Reading QR code…
					</output>
				)}
				{candidate && (
					<>
						{currentContent === candidate.content && (
							<output className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
								This is the same QR code. A clearer photo can help with
								scanning, but it won’t fix an inactive code.
							</output>
						)}
						<QRCodeSVG
							value={candidate.content}
							size={260}
							includeMargin
							level="M"
							className="mx-auto h-auto max-w-full rounded-md"
							aria-label="Replacement QR code"
						/>
						<div className="flex items-start gap-2">
							<Checkbox
								id="qr-verified"
								disabled={!!busy}
								checked={verified}
								onCheckedChange={(value) => setVerified(value === true)}
							/>
							<Label htmlFor="qr-verified" className="leading-5">
								I scanned this code in my banking app and confirmed the
								recipient matches this institution.
							</Label>
						</div>
					</>
				)}
				{error && (
					<p role="alert" className="text-sm text-destructive">
						{error}
					</p>
				)}
				<DialogFooter>
					<Button
						type="button"
						variant="outline"
						disabled={!!busy}
						onClick={() => {
							reset();
							setOpen(false);
						}}
					>
						Cancel
					</Button>
					<Button
						type="button"
						disabled={!candidate || !verified || !!busy}
						onClick={save}
					>
						{busy === "saving" && (
							<Loader2 className="mr-2 h-4 w-4 animate-spin" />
						)}
						Save replacement
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
