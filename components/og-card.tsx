/* oxlint-disable nextjs/no-img-element -- ImageResponse needs native images. */
import { readFile } from "node:fs/promises";
import { ImageResponse } from "@vercel/og";
import type { ReactNode } from "react";
import { getOgFonts } from "@/lib/og-fonts";

export const mint = "#84ebd0";
const teal = "linear-gradient(130deg, #071214 20%, #08483e 70%, #59cdb7 100%)";
const backgrounds = {
	donation: teal,
	campaign: teal,
	candidate: "linear-gradient(180deg, #071214 10%, #08483e 85%, #126351 100%)",
};
export async function ogAsset(path: string) {
	const data = await readFile("public" + path);
	return (
		"data:image/" +
		(path.endsWith(".svg") ? "svg+xml" : "png") +
		";base64," +
		data.toString("base64")
	);
}

export function locationLabel(city: string, state: string) {
	return [...new Set([city, state].filter(Boolean))].join(", ");
}

export function OgTag({ children }: { children: string }) {
	return (
		<div
			style={{
				display: "flex",
				border: "2px solid",
				borderRadius: 50,
				padding: "5px 18px",
				fontSize: children.length > 38 ? 19 : 24,
				letterSpacing: -0.6,
				maxWidth: "100%",
				overflowWrap: "anywhere",
			}}
		>
			{children}
		</div>
	);
}

export async function ogCard(
	variant: keyof typeof backgrounds,
	body: ReactNode,
	footer: string,
) {
	const [fonts, logo] = await Promise.all([
		getOgFonts(),
		ogAsset("/masjid.svg"),
	]);

	const center = variant === "candidate";
	return new ImageResponse(
		<div
			style={{
				width: 1200,
				height: 630,
				display: "flex",
				flexDirection: "column",
				alignItems: center ? "center" : "flex-start",
				background: backgrounds[variant],
				fontFamily: "Geist",
				fontWeight: 500,
				color: "white",
				padding: "54px 60px",
			}}
		>
			<svg
				width="1200"
				height="630"
				style={{ position: "absolute", left: 0, top: 0 }}
			>
				<defs>
					<pattern
						id="grid"
						width="48"
						height="48"
						patternUnits="userSpaceOnUse"
					>
						<path
							d="M48 0H0V48"
							fill="none"
							stroke={"white"}
							strokeOpacity=".04"
							strokeWidth="2"
						/>
					</pattern>
				</defs>
				<rect width="1200" height="630" fill="url(#grid)" />
			</svg>
			<div
				style={{
					display: "flex",
					alignItems: "center",
					gap: 10,
					fontWeight: 700,
					fontSize: 33,
					letterSpacing: -1.5,
				}}
			>
				<img alt="" width={60} height={60} src={logo} />
				<span>
					sedekah
					<span style={{ color: "#7ad9cd" }}>.je</span>
				</span>
			</div>
			<div
				style={{
					display: "flex",
					position: "absolute",
					left: 0,
					top: 0,
					width: 1200,
					height: 630,
				}}
			>
				{body}
			</div>
			<div
				style={{
					display: "flex",
					position: "absolute",
					bottom: 54,
					left: center ? 0 : 66,
					width: center ? 1200 : 625,
					justifyContent: center ? "center" : "flex-start",
					color: "#c7e9df",
					fontSize: 26,
					letterSpacing: -0.5,
				}}
			>
				{footer}
			</div>
		</div>,
		{ width: 1200, height: 630, fonts },
	);
}
