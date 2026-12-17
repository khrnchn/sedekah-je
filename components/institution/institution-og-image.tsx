import type { PaymentOption } from "@/app/types/institutions";
import { ogCard, ogAsset, mint } from "@/components/og-card";
import { days } from "@/lib/ramadan-voting";
import { BRAND_CONFIG, QrFrame } from "./qr-code-display";

type CampaignDay = { day: number; syawal: boolean };
type Props = { name: string; payment: PaymentOption } & (
	| { location: string; qrContent: string }
	| ({ campaign: CampaignDay } & ({ qrContent: string } | { qrImage: string }))
);

function InstitutionTitle({
	name,
	daily = false,
}: {
	name: string;
	daily?: boolean;
}) {
	const size = daily
		? name.length > 85
			? 26
			: name.length > 52
				? 34
				: name.length > 36
					? 43
					: 57
		: name.length > 120
			? 28
			: name.length > 80
				? 34
				: name.length > 55
					? 43
					: name.length > 35
						? 53
						: name.length > 22
							? 67
							: 84;
	const text =
		!daily && name.length <= 22 && name.split(" ").length >= 3
			? name.replace(/ (\S+)$/, "\u00a0$1")
			: name;
	const lineHeight = daily ? 1.06 : 1.02;
	return (
		<div
			style={{
				display: "block",
				width: "100%",
				fontSize: size,
				letterSpacing: "-0.047em",
				lineHeight,
				fontWeight: 700,
				wordBreak: /\S{18}/u.test(name) ? "break-all" : "normal",
				lineClamp: Math.floor((daily ? 154 : 286) / (size * lineHeight)),
			}}
		>
			{text}
		</div>
	);
}

function DailyHeading({
	name,
	campaign,
}: {
	name: string;
	campaign: CampaignDay;
}) {
	const { day, syawal } = campaign;
	return (
		<div
			style={{
				display: "flex",
				position: "absolute",
				left: 65,
				top: 170,
				width: 568,
				flexDirection: "column",
				alignItems: "flex-start",
			}}
		>
			<div style={{ display: "flex", alignItems: "center", gap: 28 }}>
				<span
					style={{
						fontSize: 146,
						lineHeight: 1,
						letterSpacing: -9,
						color: mint,
						fontWeight: 700,
					}}
				>
					{String(syawal ? 1 : day).padStart(2, "0")}
				</span>
				<div
					style={{
						display: "flex",
						flexDirection: "column",
						fontSize: 34,
						letterSpacing: -1,
					}}
				>
					<span>{syawal ? "Syawal" : "Ramadan"}</span>
					<span style={{ color: "#c7e9df" }}>30 Hari 30 QR</span>
				</div>
			</div>
			<div style={{ display: "flex", gap: 5, marginTop: 18 }}>
				{days.map((n) => (
					<div
						key={n}
						style={{
							display: "flex",
							height: 9,
							width: 14,
							background: n <= day ? mint : "#ffffff36",
						}}
					/>
				))}
			</div>

			<div style={{ display: "flex", width: "100%", marginTop: 29 }}>
				<InstitutionTitle daily name={name} />
			</div>
		</div>
	);
}

export async function institutionOgImage(props: Props) {
	const { name, payment } = props;
	const framed = "qrContent" in props;
	const frame = framed ? (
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
	);
	const body =
		"campaign" in props ? (
			<>
				<DailyHeading campaign={props.campaign} name={name} />
				<div
					style={{
						display: "flex",
						position: "absolute",
						left: 660,
						top: 0,
						width: 540,
						height: 630,
						background: "#00151680",
						alignItems: "center",
						justifyContent: "center",
						borderLeft: "2px dashed #84ebd060",
					}}
				>
					{frame}
				</div>
			</>
		) : (
			<>
				<div
					style={{
						display: "flex",
						position: "absolute",
						left: 66,
						top: 130,
						height: 376,
						width: 616,
						flexDirection: "column",
						justifyContent: "center",
					}}
				>
					<InstitutionTitle name={name} />
					{props.location && (
						<div
							style={{
								display: "flex",
								gap: 10,
								alignItems: "center",
								color: mint,
								marginTop: 27,
								fontSize: props.location.length > 36 ? 24 : 32,
								letterSpacing: -1,
								fontWeight: 500,
							}}
						>
							<svg
								width="32"
								height="32"
								viewBox="0 0 24 24"
								fill="none"
								stroke={mint}
								strokeWidth="2"
							>
								<path d="M20 10Q20 15 12 22Q4 15 4 10A8 8 0 1 1 20 10Z" />
								<circle cx="12" cy="10" r="3" />
							</svg>
							<span style={{ display: "block", lineClamp: 1, maxWidth: 570 }}>
								{props.location}
							</span>
						</div>
					)}
				</div>
				<div
					style={{
						display: "flex",
						position: "absolute",
						top: 508,
						left: 66,
						width: 557,
						height: 1,
						background: "#84ebd04a",
					}}
				/>
				<div
					style={{
						display: "flex",
						position: "absolute",
						left: 724,
						top: 83,
						border: "2px solid #baf1e370",
						padding: 10,
						borderRadius: 23,
						background: "#ffffff16",
						boxShadow: "0 12px 55px #01161455",
					}}
				>
					{frame}
				</div>
			</>
		);

	return ogCard(
		"donation",
		body,
		framed && payment === "duitnow"
			? "Imbas DuitNow QR untuk bersedekah ↗"
			: "Imbas QR untuk bersedekah ↗",
	);
}
