import type { PaymentOption } from "@/app/types/institutions";
import { paymentBrands } from "@/lib/payment-brands";

const CLIPBOARD_WRITE_TIMEOUT_MS = 12_000;

const canvasToPngBlob = (canvas: HTMLCanvasElement) =>
	new Promise<Blob>((resolve, reject) => {
		canvas.toBlob(
			(blob) =>
				blob ? resolve(blob) : reject(new Error("Unable to create image blob")),
			"image/png",
			1,
		);
	});

const BRAND_CANVAS_CONFIG: Record<
	PaymentOption,
	{ logo: string; banner: string; wideLogo?: boolean }
> = {
	duitnow: {
		logo: "/icons/duitnow-qr-logo.png",
		banner: "Malaysia National QR",
	},
	tng: {
		logo: "/icons/tng-logo.png",
		banner: "Touch 'n Go eWallet",
	},
	boost: {
		logo: "/icons/boost-logo.png",
		banner: "Boost",
		wideLogo: true,
	},
	toyyibpay: {
		logo: "/icons/toyyibpay-logo.png",
		banner: "ToyyibPay",
		wideLogo: true,
	},
};

const loadImage = (src: string) =>
	new Promise<HTMLImageElement>((resolve, reject) => {
		const img = document.createElement("img");
		img.crossOrigin = "anonymous";
		img.onload = () => resolve(img);
		img.onerror = reject;
		img.src = src;
	});

const drawContainedImage = (
	ctx: CanvasRenderingContext2D,
	img: HTMLImageElement,
	x: number,
	y: number,
	width: number,
	height: number,
) => {
	const ratio = Math.min(width / img.naturalWidth, height / img.naturalHeight);
	const drawWidth = img.naturalWidth * ratio;
	const drawHeight = img.naturalHeight * ratio;
	ctx.drawImage(
		img,
		x + (width - drawWidth) / 2,
		y + (height - drawHeight) / 2,
		drawWidth,
		drawHeight,
	);
};

/**
 * Draws a branded 600x600 share image. `svg` must be the rendered QR SVG for
 * `qrContent`, or omitted when the institution only has an uploaded `qrImage`.
 */
export async function renderQrCanvas({
	svg,
	qrImage,
	name,
	supportedPayment,
}: {
	svg?: SVGElement | null;
	qrImage?: string;
	name: string;
	supportedPayment?: PaymentOption[];
}): Promise<HTMLCanvasElement> {
	if (!svg) {
		if (!qrImage) throw new Error("QR unavailable");
		const res = await fetch(qrImage);
		const objectUrl = URL.createObjectURL(await res.blob());
		try {
			const imageEl = await loadImage(objectUrl);
			const canvas = document.createElement("canvas");
			canvas.width = imageEl.naturalWidth;
			canvas.height = imageEl.naturalHeight;
			const ctx = canvas.getContext("2d");
			if (!ctx) throw new Error("Canvas context unavailable");
			ctx.drawImage(imageEl, 0, 0);
			return canvas;
		} finally {
			URL.revokeObjectURL(objectUrl);
		}
	}

	const payment = supportedPayment?.[0];
	const brand = payment ? paymentBrands[payment] : undefined;
	const brandCfg = payment ? BRAND_CANVAS_CONFIG[payment] : undefined;
	const canvas = document.createElement("canvas");
	const size = 600;
	const ctx = canvas.getContext("2d");
	canvas.width = size;
	canvas.height = size;
	if (!ctx) throw new Error("Canvas context unavailable");

	if (brandCfg && brand) {
		const accent = brand.color;
		const isDuitNow = payment === "duitnow";
		const cardW = 420;
		const cardH = 490;
		const cardX = (size - cardW) / 2;
		const cardY = 85;
		const outerR = 24;
		const innerPad = 18;
		const bannerH = 60;
		const innerW = cardW - innerPad * 2;
		const innerH = cardH - innerPad - bannerH;
		const innerR = 16;

		ctx.fillStyle = "#ffffff";
		ctx.fillRect(0, 0, size, size);

		ctx.fillStyle = "#111827";
		ctx.font = "700 18px sans-serif";
		ctx.textAlign = "center";
		ctx.fillText("SedekahJe", size / 2, 52);

		// Outer brand card (sharp 90deg bottom-left only for DuitNow)
		ctx.fillStyle = accent;
		ctx.beginPath();
		ctx.roundRect(
			cardX,
			cardY,
			cardW,
			cardH,
			isDuitNow ? [outerR, outerR, outerR, 0] : outerR,
		);
		ctx.fill();

		// Inner white card
		ctx.fillStyle = "#ffffff";
		ctx.beginPath();
		ctx.roundRect(
			cardX + innerPad,
			cardY + innerPad,
			innerW,
			innerH,
			isDuitNow ? [innerR, innerR, innerR, 0] : innerR,
		);
		ctx.fill();

		// Official brand logo at top center
		try {
			const logo = await loadImage(brandCfg.logo);
			const logoW = brandCfg.wideLogo ? 160 : 88;
			const logoH = brandCfg.wideLogo ? 56 : 72;
			const logoY = cardY + innerPad + (brandCfg.wideLogo ? 22 : 14);
			drawContainedImage(ctx, logo, size / 2 - logoW / 2, logoY, logoW, logoH);
		} catch (error) {
			console.error("QR logo render error:", error);
		}

		const qrSize = 236;
		const qrClone = svg.cloneNode(true) as SVGElement;
		qrClone.setAttribute("width", String(qrSize));
		qrClone.setAttribute("height", String(qrSize));
		for (const element of Array.from(qrClone.querySelectorAll("*"))) {
			const fill = element.getAttribute("fill");
			if (fill && fill !== "none" && fill.toLowerCase() !== "#ffffff") {
				element.setAttribute("fill", accent);
			}
		}

		const svgUrl = URL.createObjectURL(
			new Blob([new XMLSerializer().serializeToString(qrClone)], {
				type: "image/svg+xml;charset=utf-8",
			}),
		);
		try {
			const qrImageEl = await loadImage(svgUrl);
			ctx.drawImage(
				qrImageEl,
				(size - qrSize) / 2,
				cardY + innerPad + 98,
				qrSize,
				qrSize,
			);
		} finally {
			URL.revokeObjectURL(svgUrl);
		}

		// Institution name inside white box below QR
		ctx.fillStyle = "#475569";
		ctx.font = "600 15px sans-serif";
		ctx.textAlign = "center";
		const maxNameWidth = innerW - 28;
		const upperName = name.toUpperCase();
		let displayName = upperName;
		if (ctx.measureText(displayName).width > maxNameWidth) {
			let prefix = upperName;
			while (
				prefix.length > 12 &&
				ctx.measureText(`${prefix}...`).width > maxNameWidth
			) {
				prefix = prefix.slice(0, -1);
			}
			displayName = `${prefix}...`;
		}
		ctx.fillText(displayName, size / 2, cardY + innerPad + 368);

		// Bottom brand banner
		ctx.fillStyle = "#ffffff";
		ctx.font = "700 22px sans-serif";
		ctx.textAlign = "center";
		ctx.fillText(brandCfg.banner, size / 2, cardY + cardH - 22);

		return canvas;
	}

	const qrCardSize = 350;
	const qrSize = 250;

	ctx.fillStyle = "#ffffff";
	ctx.fillRect(0, 0, size, size);

	ctx.fillStyle = "#111827";
	ctx.font = "700 18px sans-serif";
	ctx.textAlign = "center";
	ctx.fillText("SedekahJe", size / 2, 92);

	const cardX = (size - qrCardSize) / 2;
	const cardY = 125;
	ctx.fillStyle = brand?.color ?? "#e5e7eb";
	ctx.beginPath();
	ctx.roundRect(cardX, cardY, qrCardSize, qrCardSize, 24);
	ctx.fill();

	if (payment && paymentLogoMap[payment]) {
		try {
			const logo = await loadImage(paymentLogoMap[payment]);
			const logoWidth = payment === "toyyibpay" ? 118 : 58;
			const logoHeight = 58;
			const logoX = (size - logoWidth) / 2;
			const logoY = cardY + 8;

			ctx.fillStyle = "#ffffff";
			ctx.beginPath();
			ctx.roundRect(logoX - 8, logoY - 4, logoWidth + 16, logoHeight + 8, 999);
			ctx.fill();

			if (payment !== "tng" && payment !== "toyyibpay") {
				ctx.fillStyle = brand?.color ?? "#e5e7eb";
				ctx.beginPath();
				ctx.arc(
					size / 2,
					logoY + logoHeight / 2,
					logoHeight / 2,
					0,
					Math.PI * 2,
				);
				ctx.fill();
			}

			drawContainedImage(ctx, logo, logoX, logoY, logoWidth, logoHeight);
		} catch (error) {
			console.error("QR logo render error:", error);
		}
	}

	const qrBackgroundSize = 282;
	const qrBackgroundX = (size - qrBackgroundSize) / 2;
	const qrBackgroundY = cardY + 52;
	ctx.fillStyle = "#ffffff";
	ctx.beginPath();
	ctx.roundRect(
		qrBackgroundX,
		qrBackgroundY,
		qrBackgroundSize,
		qrBackgroundSize,
		12,
	);
	ctx.fill();

	const qrClone = svg.cloneNode(true) as SVGElement;
	qrClone.setAttribute("width", String(qrSize));
	qrClone.setAttribute("height", String(qrSize));
	for (const element of Array.from(qrClone.querySelectorAll("*"))) {
		const fill = element.getAttribute("fill");
		if (fill && fill !== "none" && fill.toLowerCase() !== "#ffffff") {
			element.setAttribute("fill", brand?.color ?? "#111827");
		}
	}

	const svgUrl = URL.createObjectURL(
		new Blob([new XMLSerializer().serializeToString(qrClone)], {
			type: "image/svg+xml;charset=utf-8",
		}),
	);
	try {
		const qrImageEl = await loadImage(svgUrl);
		ctx.drawImage(
			qrImageEl,
			(size - qrSize) / 2,
			qrBackgroundY + (qrBackgroundSize - qrSize) / 2,
			qrSize,
			qrSize,
		);
	} finally {
		URL.revokeObjectURL(svgUrl);
	}

	ctx.fillStyle = "#111827";
	ctx.font = "700 20px sans-serif";
	ctx.textAlign = "center";
	let displayName = name;
	while (ctx.measureText(displayName).width > 500 && displayName.length > 12) {
		displayName = `${displayName.slice(0, -2)}...`;
	}
	ctx.fillText(displayName, size / 2, 535);

	return canvas;
}

export async function copyCanvasToClipboard(canvas: HTMLCanvasElement) {
	if (!navigator.clipboard?.write || !("ClipboardItem" in window)) {
		throw new Error("Image clipboard is not supported");
	}
	const pngBlob = await canvasToPngBlob(canvas);

	let timeoutId: number | undefined;
	try {
		await Promise.race([
			navigator.clipboard.write([
				new ClipboardItem({ [pngBlob.type]: pngBlob }),
			]),
			new Promise<never>((_resolve, reject) => {
				timeoutId = window.setTimeout(
					() => reject(new Error("Clipboard write timed out")),
					CLIPBOARD_WRITE_TIMEOUT_MS,
				);
			}),
		]);
	} finally {
		if (timeoutId !== undefined) window.clearTimeout(timeoutId);
	}
}

export type ShareCanvasResult = "shared" | "unsupported" | "cancelled";

/**
 * Shares a rendered QR canvas through the native share sheet. Returns
 * "unsupported" when the browser cannot share files so callers can fall back
 * to downloading, and "cancelled" when the user dismisses the sheet.
 */
export async function shareCanvas({
	canvas,
	filename,
	title,
	text,
}: {
	canvas: HTMLCanvasElement;
	filename: string;
	title: string;
	text?: string;
}): Promise<ShareCanvasResult> {
	if (typeof navigator === "undefined" || !navigator.share) {
		return "unsupported";
	}

	const pngBlob = await canvasToPngBlob(canvas);
	const file = new File([pngBlob], filename, { type: "image/png" });

	let canShareFiles = false;
	try {
		canShareFiles =
			typeof navigator.canShare === "function" &&
			navigator.canShare({ files: [file] });
	} catch {
		canShareFiles = false;
	}
	if (!canShareFiles) return "unsupported";

	try {
		await navigator.share({ files: [file], title, text });
		return "shared";
	} catch (error) {
		if (error instanceof Error && error.name === "AbortError") {
			return "cancelled";
		}
		throw error;
	}
}

export function downloadCanvas(canvas: HTMLCanvasElement, filename: string) {
	const link = document.createElement("a");
	link.href = canvas.toDataURL("image/png");
	link.download = filename;
	document.body.appendChild(link);
	link.click();
	document.body.removeChild(link);
}
