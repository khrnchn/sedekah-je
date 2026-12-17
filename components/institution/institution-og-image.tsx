import type { PaymentOption } from "@/app/types/institutions";
import { ogCard, ogAsset, OgTag } from "@/components/og-card";
import { BRAND_CONFIG, QrFrame } from "./qr-code-display";

type Props = { name: string; tag: string; payment: PaymentOption } & (
	| { qrContent: string }
	| { qrImage: string }
);

export async function institutionOgImage(props: Props) {
	const { name, tag, payment } = props;
	const size =
		name.length > 120
			? 28
			: name.length > 80
				? 34
				: name.length > 55
					? 43
					: name.length > 35
						? 53
						: name.length > 22
							? 67
							: 82;
	const framed = "qrContent" in props;
	return ogCard(
		"donation",
		<>
			<div
				style={{
					display: "flex",
					position: "absolute",
					left: 66,
					top: 134,
					width: 608,
					height: 376,
					flexDirection: "column",
					alignItems: "flex-start",
					justifyContent: "center",
				}}
			>
				{tag && <OgTag>{tag}</OgTag>}
				<div
					style={{
						display: "flex",
						marginTop: 22,
						fontSize: size,
						letterSpacing: "-0.045em",
						lineHeight: 1.04,
						fontWeight: 700,
						width: "100%",
						wordBreak: /\S{18}/u.test(name) ? "break-all" : "normal",
						lineClamp: Math.floor(285 / (size * 1.04)),
					}}
				>
					{name.length <= 22 && name.split(" ").length >= 3
						? name.replace(/ (\S+)$/, "\u00a0$1")
						: name}
				</div>
			</div>
			<div
				style={{
					display: "flex",
					position: "absolute",
					left: 710,
					top: 0,
					width: 430,
					height: 630,
					justifyContent: "center",
					alignItems: "center",
				}}
			>
				<div
					style={{
						display: "flex",
						background: "white",
						borderRadius: 22,
						padding: 16,
						boxShadow: "0 16px 60px rgba(2,62,48,0.14)",
					}}
				>
					{framed ? (
						<QrFrame
							decorative
							size={396}
							qrContent={props.qrContent}
							supportedPayment={[payment]}
							ogLogo={await ogAsset(BRAND_CONFIG[payment].logo)}
						/>
					) : (
						<img
							src={props.qrImage}
							width={396}
							height={396}
							alt="QR"
							style={{ objectFit: "contain" }}
						/>
					)}
				</div>
			</div>
		</>,
		framed && payment === "duitnow"
			? "Imbas DuitNow QR untuk bersedekah ↗"
			: "Imbas QR untuk bersedekah ↗",
	);
}
