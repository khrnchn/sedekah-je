import { canvasToPngBlob, renderQrCanvas } from "./qr-image";

export async function qrFile(
	input: Parameters<typeof renderQrCanvas>[0],
	slug: string,
) {
	const canvas = await renderQrCanvas(input);
	const blob = await canvasToPngBlob(canvas);
	return new File([blob], "sedekahje-" + slug + ".png", { type: "image/png" });
}

export function supportsImageSharing() {
	return (
		(navigator.maxTouchPoints > 0 || matchMedia("(pointer: coarse)").matches) &&
		!!navigator.share &&
		!!navigator.canShare
	);
}

export function canSaveImages(files: File[]) {
	try {
		return (
			files.length > 0 &&
			supportsImageSharing() &&
			!!navigator.canShare?.({ files })
		);
	} catch {
		return false;
	}
}

export async function shareImages(files: File[]) {
	try {
		if (!navigator.share) return false;
		// Send only image files, keeping image-only Shortcuts available.
		await navigator.share({ files });
		return true;
	} catch (error) {
		return error instanceof Error && error.name === "AbortError";
	}
}

export async function downloadImages(files: File[]) {
	if (!files.length) return;
	let blob: Blob = files[0];
	let name = files[0].name;
	if (files.length > 1) {
		const { zipSync } = await import("fflate");
		const entries = await Promise.all(
			files.map(async (file, i) => [
				String(i + 1).padStart(2, "0") +
					"-" +
					file.name.replace(/[^a-zA-Z0-9._-]/g, "-"),
				new Uint8Array(await file.arrayBuffer()),
			]),
		);
		blob = new Blob(
			[new Uint8Array(zipSync(Object.fromEntries(entries), { level: 0 }))],
			{ type: "application/zip" },
		);
		name = "sedekahje-qr.zip";
	}
	const url = URL.createObjectURL(blob);
	const link = document.createElement("a");
	link.href = url;
	link.download = name;
	document.body.appendChild(link);
	link.click();
	link.remove();
	window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}
