/* oxlint-disable nextjs/no-img-element -- ImageResponse needs native images. */
import {
	ogCard,
	ogAsset,
	mint,
	OgTag,
	locationLabel,
} from "@/components/og-card";
import { moonPath } from "@/lib/ramadan-voting";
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
				<div style={{ display: "flex", color: mint }}>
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
					Undi 3 masjid pilihan anda.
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
			? 32
			: title.length > 60
				? 42
				: title.length > 32
					? 56
					: 78;
	const location = locationLabel(row.city, row.state);
	return ogCard(
		"candidate",
		<>
			<div
				style={{
					display: "flex",
					position: "absolute",
					top: 156,
					left: 0,
					width: 1200,
					justifyContent: "center",
					alignItems: "center",
					gap: 30,
				}}
			>
				{[1, 4, 7, 10, 13, 15, 18, 21, 24, 27, 30].map((day, i) => {
					const diameter = 72 - Math.abs(i - 5) * 8;
					return (
						<svg
							key={day}
							width={diameter}
							height={diameter}
							viewBox="-11 -11 22 22"
						>
							<circle r="10" fill={mint} fillOpacity=".1" />
							<path
								d={moonPath(day)}
								fill={mint}
								transform={day > 15 ? "scale(-1 1)" : "scale(1 1)"}
							/>
						</svg>
					);
				})}
			</div>
			<div
				style={{
					display: "flex",
					position: "absolute",
					top: 242,
					left: 60,
					width: 1080,
					height: 264,
					alignItems: "center",
					justifyContent: "center",
					flexDirection: "column",
					textAlign: "center",
				}}
			>
				<span style={{ fontSize: 30, letterSpacing: -0.7, color: mint }}>
					30 Hari 30 QR · Ramadan 2027
				</span>
				<div
					style={{
						display: "block",
						textAlign: "center",
						maxWidth: 1080,
						fontSize: size,
						letterSpacing: "-0.05em",
						lineHeight: 1.06,
						fontWeight: 700,
						marginTop: 14,
						lineClamp: Math.floor(156 / (size * 1.06)),
						wordBreak: /\S{24}/u.test(title) ? "break-all" : "normal",
					}}
				>
					{title}
				</div>
				<span
					style={{
						fontSize: location.length > 55 ? 24 : 32,
						color: "#c7e9df",
						letterSpacing: -0.8,
						marginTop: 16,
						display: "block",
						lineClamp: 1,
					}}
				>
					{location}
				</span>
			</div>
		</>,
		deadline,
	);
}
