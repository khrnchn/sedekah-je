/* oxlint-disable nextjs/no-img-element -- ImageResponse needs native images. */
import { readFile } from "node:fs/promises";
import { ImageResponse } from "@vercel/og";
import type { ReactNode } from "react";
import { getOgFonts } from "@/lib/og-fonts";

const backgrounds = {
	donation: "linear-gradient(125deg, #f7fbf7 5%, #ccf6e6 48%, #79ddcd 100%)",
	campaign: "linear-gradient(130deg, #071214 20%, #08483e 70%, #59cdb7 100%)",
	candidate: "linear-gradient(30deg, #9ae4d7 0%, #cefae4 48%, #fff1b9 100%)",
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
	const dark = variant === "campaign";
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
				color: dark ? "white" : "#071e1b",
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
							stroke={dark ? "white" : "#071e1b"}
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
					<span style={{ color: dark ? "#7ad9cd" : "#1c716a" }}>.je</span>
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
					color: dark ? "#c7e9df" : "#071e1b",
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
