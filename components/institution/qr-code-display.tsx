import Image from "next/image";
import { QRCodeSVG } from "qrcode.react";
import { type ButtonHTMLAttributes, type Ref, forwardRef } from "react";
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

export const BRAND_CONFIG: Record<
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

// ImageResponse has no Tailwind or Next image loader. Use the same frame
// with explicit dimensions and an embedded payment logo for share cards.
export function QrFrame(
	props: Props & { ogLogo?: string; buttonRef?: Ref<HTMLButtonElement> },
) {
	const {
		qrContent,
		ogLogo,
		buttonRef,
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
	const brandCfg = payment ? BRAND_CONFIG[payment] : undefined;
	const isDuitNow = payment === "duitnow";
	const accentColor = brand?.color ?? "#111827";

	const frameStyle = {
		...(fluid
			? { padding: "4.5%", paddingBottom: 0 }
			: {
					width: size,
					minHeight: Math.round(size * 1.15),
					padding: Math.round(size * 0.045),
					paddingBottom: 0,
				}),
		backgroundColor: brand?.color ?? "#e5e7eb",
		...(ogLogo && {
			display: "flex",
			flexDirection: "column" as const,
			alignItems: "center",
			borderRadius: 14,
			borderBottomLeftRadius: isDuitNow ? 0 : 14,
		}),
		...style,
	};

	const frameClassName = cn(
		"relative flex max-w-full flex-col items-center justify-between overflow-hidden rounded-xl [container-type:inline-size]",
		fluid && "w-full",
		className,
		isDuitNow && "rounded-bl-none",
	);

	const qrSize = ogLogo
		? Math.round(size * 0.7)
		: fluid
			? 256
			: Math.round(size * (name ? 0.72 : 0.8));
	// QR scanners require a white background for reliable reads.
	const face = (
		<div
			style={
				ogLogo
					? {
							display: "flex",
							flexDirection: "column",
							alignItems: "center",
							width: "100%",
							padding: "12px 0 24px",
							background: "white",
							borderRadius: 8,
							borderBottomLeftRadius: isDuitNow ? 0 : 8,
						}
					: undefined
			}
			className={cn(
				"flex w-full flex-1 flex-col items-center justify-center rounded-lg bg-white px-[4.5%] py-[3.5%]",
				isDuitNow && "rounded-bl-none",
			)}
		>
			{brandCfg &&
				(ogLogo ? (
					// oxlint-disable-next-line nextjs/no-img-element -- ImageResponse needs a native image.
					<img
						src={ogLogo}
						alt={brand?.label ?? "Payment"}
						width={brandCfg.wideLogo ? 160 : 80}
						height={60}
						style={{ objectFit: "contain", marginBottom: 12 }}
					/>
				) : (
					<div className="mb-[2%] flex h-[15%] w-full items-center justify-center">
						<Image
							src={brandCfg.logo}
							width={160}
							height={80}
							alt={brand?.label ?? "Payment"}
							className={cn(
								"h-auto object-contain",
								brandCfg.wideLogo ? "max-h-full w-[48%]" : "max-h-full w-[24%]",
							)}
						/>
					</div>
				))}
			<QRCodeSVG
				value={qrContent}
				level="M"
				fgColor={accentColor}
				size={qrSize}
				style={
					ogLogo ? undefined : { width: name ? "76%" : "84%", height: "auto" }
				}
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
	);
	const banner = (
		<div
			className="flex w-full items-center justify-center py-[4%] text-center font-bold tracking-tight text-white"
			style={{
				...(ogLogo && {
					display: "flex",
					alignItems: "center",
					justifyContent: "center",
					height: 62,
					fontWeight: 700,
					color: "white",
					letterSpacing: -1,
				}),
				fontSize: fluid
					? "clamp(10px, 5.2cqw, 22px)"
					: Math.max(10, Math.round(size * 0.068)),
			}}
		>
			{brandCfg?.banner ?? "SedekahJe"}
		</div>
	);

	if (ogLogo)
		return (
			<div style={frameStyle}>
				{face}
				{banner}
			</div>
		);
	if (decorative) {
		return (
			<span aria-hidden style={frameStyle} className={frameClassName}>
				{face}
				{banner}
			</span>
		);
	}

	return (
		<button
			type="button"
			style={frameStyle}
			className={frameClassName}
			ref={buttonRef}
			{...buttonProps}
		>
			{face}
			{banner}
		</button>
	);
}
const QrCodeDisplay = forwardRef<HTMLButtonElement, Props>((props, ref) => (
	<QrFrame {...props} buttonRef={ref} />
));
QrCodeDisplay.displayName = "QrCodeDisplay";

export default QrCodeDisplay;
