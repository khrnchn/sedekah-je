/* oxlint-disable nextjs/no-img-element -- ImageResponse needs native images. */
import { ogCard, ogAsset, OgTag, locationLabel } from "@/components/og-card";
import { days, moonPath } from "@/lib/ramadan-voting";
import { capitalizeWords } from "@/lib/utils";

const deadline = "Undian ditutup pada 7 Februari, 6 petang";

export async function campaignOgImage() {
	return ogCard(
		"campaign",
		<>
			<div
				style={{
					display: "flex",
					position: "absolute",
					top: 114,
					left: 66,
					height: 412,
					flexDirection: "column",
					alignItems: "flex-start",
					justifyContent: "center",
				}}
			>
				<div style={{ display: "flex", color: "#84ebd0" }}>
					<OgTag>Ramadan 2027</OgTag>
				</div>
				<span
					style={{
						marginTop: 22,
						fontSize: 84,
						lineHeight: 1.02,
						fontWeight: 700,
						letterSpacing: -4,
					}}
				>
					30 Hari 30 QR
				</span>
				<span
					style={{
						marginTop: 16,
						color: "#c7e9df",
						fontSize: 33,
						letterSpacing: -1,
					}}
				>
					Undi sehingga 3 masjid pilihan anda.
				</span>
			</div>
			<img
				alt=""
				src={await ogAsset("/og/ramadan-ballot.png")}
				width={510}
				height={600}
				style={{
					position: "absolute",
					left: 690,
					top: 99,
					borderRadius: 26,
					boxShadow: "0 0 0 10px rgba(255,255,255,0.1)",
				}}
			/>
		</>,
		deadline,
	);
}

export function candidateOgImage(row: {
	name: string;
	city: string;
	state: string;
}) {
	const title = "Undi " + capitalizeWords(row.name);
	const size =
		title.length > 95
			? 35
			: title.length > 60
				? 46
				: title.length > 32
					? 62
					: 78;
	return ogCard(
		"candidate",
		<>
			<div
				style={{
					display: "flex",
					position: "absolute",
					top: 124,
					left: 60,
					width: 1080,
					height: 318,
					flexDirection: "column",
					alignItems: "center",
					justifyContent: "center",
					textAlign: "center",
				}}
			>
				<OgTag>30 Hari 30 QR · Ramadan 2027</OgTag>
				<div
					style={{
						display: "flex",
						marginTop: 22,
						fontSize: size,
						letterSpacing: "-0.05em",
						lineHeight: 1.04,
						fontWeight: 700,
						lineClamp: Math.floor(180 / (size * 1.04)),
						textAlign: "center",
						justifyContent: "center",
						width: "100%",
						wordBreak: /\S{24}/u.test(title) ? "break-all" : "normal",
					}}
				>
					{title}
				</div>
				<span style={{ marginTop: 16, fontSize: 33, letterSpacing: -1 }}>
					{locationLabel(row.city, row.state)}
				</span>
			</div>
			<div
				style={{
					display: "flex",
					position: "absolute",
					top: 460,
					left: 96,
					gap: 12,
				}}
			>
				{days.map((n) => (
					<svg key={n} width="22" height="22" viewBox="-11 -11 22 22">
						<circle r="10" fill="#11695d" fillOpacity=".12" />
						<path
							d={moonPath(n)}
							fill="#11695d"
							transform={n > 15 ? "scale(-1 1)" : "scale(1 1)"}
						/>
					</svg>
				))}
			</div>
		</>,
		deadline,
	);
}
