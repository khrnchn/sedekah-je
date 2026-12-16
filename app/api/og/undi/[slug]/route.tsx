import { readFile } from "node:fs/promises";
import { ImageResponse } from "@vercel/og";
import { sql } from "drizzle-orm";
import { selectable } from "@/app/ramadhan/undi/store";
import { db } from "@/db";
import { days, moonPath } from "@/lib/ramadan-voting";
import { capitalizeWords } from "@/lib/utils";

export async function GET(
	_: Request,
	{ params }: { params: Promise<{ slug: string }> },
) {
	const { slug } = await params;
	const [row] = await db.execute<{ name: string; state: string }>(
		sql`select name,state from institutions i where slug=${slug} and ${selectable}`,
	);
	if (!row && slug !== "_") return new Response(null, { status: 404 });
	const title = row
		? capitalizeWords(row.name).slice(0, 90)
		: "30 Masjid, Pilihan Anda";
	const [regular, bold] = await Promise.all(
		["Regular", "Bold"].map((weight) =>
			readFile(`public/fonts/poppins/Poppins-${weight}.ttf`),
		),
	);
	return new ImageResponse(
		<div
			style={{
				display: "flex",
				flexDirection: "column",
				justifyContent: "space-between",
				padding: "56px 72px",
				width: "100%",
				height: "100%",
				background: "#062f31",
				color: "white",
				fontFamily: "Poppins",
				fontWeight: 400,
				fontSize: 30,
			}}
		>
			<div style={{ display: "flex", justifyContent: "space-between" }}>
				<span style={{ color: "#7dd8cb" }}>sedekah.je</span>
				<span style={{ color: "#b7cbca" }}>30 Hari 30 QR · Ramadan 2027</span>
			</div>
			<div style={{ display: "flex", flexDirection: "column" }}>
				<span style={{ color: "#f6cb6b", fontSize: 34 }}>
					{row ? "Jom undi" : "Siapa yang akan mengisinya?"}
				</span>
				<span
					style={{
						fontSize: title.length > 48 ? 48 : 68,
						fontWeight: 700,
						lineHeight: 1.15,
						letterSpacing: "-0.02em",
					}}
				>
					{title}
				</span>
				<span style={{ color: "#b7cbca", marginTop: 10 }}>
					{row
						? `${row.state} · Undi hingga 31 Januari`
						: "Undi hingga 31 Januari"}
				</span>
			</div>
			<div style={{ display: "flex", flexWrap: "wrap", width: 1056 }}>
				{days.map((n) => (
					<div
						key={n}
						style={{
							display: "flex",
							justifyContent: "center",
							width: 105.6,
							height: 62,
						}}
					>
						<svg width="48" height="48" viewBox="-11 -11 22 22">
							<circle
								r="10"
								fill={n > 20 && n !== 27 ? "#f6cb6b" : "white"}
								fillOpacity={n > 20 && n !== 27 ? 0.3 : 0.09}
							/>
							<path
								d={moonPath(n)}
								fill={n === 27 ? "#7dd8cb" : n > 20 ? "#f6cb6b" : "#8ba3a3"}
								transform={n > 15 ? "scale(-1 1)" : undefined}
							/>
						</svg>
					</div>
				))}
			</div>
		</div>,
		{
			width: 1200,
			height: 630,
			fonts: [
				{ name: "Poppins", data: regular, weight: 400 },
				{ name: "Poppins", data: bold, weight: 700 },
			],
		},
	);
}
