import Image from "next/image";
import { QRCodeSVG } from "qrcode.react";
import { type ButtonHTMLAttributes, forwardRef } from "react";
import type { Institution, PaymentOption } from "@/app/types/institutions";
import { paymentBrands } from "@/lib/payment-brands";
import { cn } from "@/lib/utils";

type Props = Pick<Institution, "qrContent" | "supportedPayment"> & {
	size?: number;
	/** Fill the parent's width as a square instead of a fixed `size`. */
	fluid?: boolean;
	/** Render a plain element, for use inside another interactive control. */
	decorative?: boolean;
} & ButtonHTMLAttributes<HTMLButtonElement>;

const QrCodeDisplay = forwardRef<HTMLButtonElement, Props>((props, ref) => {
	const {
		qrContent,
		supportedPayment,
		size = 160,
		fluid = false,
		decorative = false,
		className,
		style,
		...buttonProps
	} = props;

	if (!qrContent) {
		console.warn("No QR content provided");
		return null;
	}

	const payment = supportedPayment?.[0] as PaymentOption | undefined;
	const brand = payment ? paymentBrands[payment] : undefined;

	const frameStyle = {
		// Percentage padding resolves against the parent's width, which only equals our own in fluid mode.
		...(fluid
			? { padding: "5%", paddingTop: "10%" }
			: {
					width: size,
					height: size,
					padding: size * 0.05,
					paddingTop: size * 0.1,
				}),
		backgroundColor: brand?.color ?? "#e5e7eb",
		...style,
	};
	const frameClassName = cn(
		"relative flex flex-col items-center justify-center rounded-lg",
		fluid && "aspect-square w-full",
		className,
	);
	const inner = (
		<>
			{/* bg-white is intentional: QR scanners require a white background for reliable reads */}
			<div className="bg-white rounded flex flex-col items-center justify-center w-full h-full">
				{supportedPayment?.[0] === "duitnow" && (
					<div
						style={{
							width: "20%",
							height: "20%",
							backgroundColor: brand?.color,
						}}
						className="absolute top-0 flex items-center justify-center rounded-full border-4 border-white"
					>
						<Image
							src="/icons/duitnow.png"
							fill
							sizes={`${size * 0.2}px`}
							alt="DuitNow"
							className="object-contain"
						/>
					</div>
				)}
				{supportedPayment?.[0] === "tng" && (
					<div
						style={{
							width: "20%",
							height: "20%",
						}}
						className="absolute top-0 flex items-center justify-center"
					>
						<Image
							src="/icons/tng.png"
							fill
							sizes={`${size * 0.2}px`}
							alt="TNG"
							className="object-contain"
						/>
					</div>
				)}
				{supportedPayment?.[0] === "boost" && (
					<div
						style={{
							width: "20%",
							height: "20%",
							backgroundColor: brand?.color,
						}}
						className="absolute top-0 flex items-center justify-center rounded-full border-4 border-white"
					>
						<Image
							src="/icons/boost.png"
							fill
							sizes={`${size * 0.2}px`}
							alt="Boost"
							className="object-contain rounded-full"
						/>
					</div>
				)}
				{supportedPayment?.[0] === "toyyibpay" && (
					<div
						style={{
							width: "34%",
							height: "20%",
						}}
						className="absolute top-0 flex items-center justify-center"
					>
						<Image
							src="/icons/toyyibpay-wordmark.png"
							fill
							sizes={`${size * 0.34}px`}
							alt="ToyyibPay"
							className="object-contain"
						/>
					</div>
				)}
				<QRCodeSVG
					value={qrContent}
					level="M"
					size={fluid ? 256 : size * 0.7}
					style={{ width: "78%", height: "auto" }}
				/>
			</div>
		</>
	);

	if (decorative) {
		return (
			<span aria-hidden style={frameStyle} className={frameClassName}>
				{inner}
			</span>
		);
	}

	return (
		<button
			type="button"
			style={frameStyle}
			className={frameClassName}
			ref={ref}
			{...buttonProps}
		>
			{inner}
		</button>
	);
});

QrCodeDisplay.displayName = "QrCodeDisplay";

export default QrCodeDisplay;
