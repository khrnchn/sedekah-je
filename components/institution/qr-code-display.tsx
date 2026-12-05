import Image from "next/image";
import { QRCodeSVG } from "qrcode.react";
import { type ButtonHTMLAttributes, forwardRef } from "react";
import type { Institution, PaymentOption } from "@/app/types/institutions";
import { paymentBrands } from "@/lib/payment-brands";
import { cn } from "@/lib/utils";

type Props = Pick<Institution, "qrContent" | "supportedPayment"> & {
	name?: string;
	size?: number;
	/** Fill the parent's width instead of a fixed `size`. */
	fluid?: boolean;
	/** Render a plain element, for use inside another interactive control. */
	decorative?: boolean;
} & ButtonHTMLAttributes<HTMLButtonElement>;

const QrCodeDisplay = forwardRef<HTMLButtonElement, Props>((props, ref) => {
	const {
		qrContent,
		supportedPayment,
		name,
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
	const isDuitNow = payment === "duitnow";

	if (isDuitNow) {
		const duitNowStyle = {
			...(fluid
				? { padding: "4.5%", paddingBottom: 0 }
				: {
						width: size,
						height: Math.round(size * 1.15),
						padding: Math.round(size * 0.045),
						paddingBottom: 0,
					}),
			backgroundColor: brand?.color ?? "#ED2C67",
			...style,
		};

		const duitNowClassName = cn(
			"relative flex flex-col items-center justify-between overflow-hidden rounded-xl [container-type:inline-size]",
			fluid && "aspect-[6/7] w-full",
			className,
			"rounded-bl-none",
		);

		const duitNowInner = (
			<>
				{/* PayNet DuitNow QR guidelines: rounded on 3 corners, sharp 90deg bottom-left */}
				{/* bg-white is intentional: QR scanners require a white background for reliable reads */}
				<div className="flex w-full flex-1 flex-col items-center justify-center rounded-lg rounded-bl-none bg-white px-[6%] py-[5%]">
					<Image
						src="/icons/duitnow-qr-logo.png"
						width={120}
						height={120}
						alt="DuitNow QR"
						className="mb-[3%] h-auto w-[28%] object-contain"
					/>
					<QRCodeSVG
						value={qrContent}
						level="M"
						fgColor={brand?.color ?? "#ED2C67"}
						size={fluid ? 256 : Math.round(size * 0.68)}
						style={{ width: "74%", height: "auto" }}
					/>
					{name && (
						<span
							className="mt-[3%] line-clamp-2 max-w-[92%] text-center font-medium uppercase leading-tight text-slate-600"
							style={{
								fontSize: fluid
									? "clamp(8px, 3.6cqw, 14px)"
									: Math.max(8, Math.round(size * 0.048)),
							}}
						>
							{name}
						</span>
					)}
				</div>
				<div
					className="flex w-full items-center justify-center py-[4%] text-center font-bold tracking-tight text-white"
					style={{
						fontSize: fluid
							? "clamp(10px, 5.2cqw, 22px)"
							: Math.max(10, Math.round(size * 0.068)),
					}}
				>
					Malaysia National QR
				</div>
			</>
		);

		if (decorative) {
			return (
				<span aria-hidden style={duitNowStyle} className={duitNowClassName}>
					{duitNowInner}
				</span>
			);
		}

		return (
			<button
				type="button"
				style={duitNowStyle}
				className={duitNowClassName}
				ref={ref}
				{...buttonProps}
			>
				{duitNowInner}
			</button>
		);
	}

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
			<div className="flex h-full w-full flex-col items-center justify-center rounded bg-white">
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
							className="rounded-full object-contain"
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
