import { ImageResponse } from "@vercel/og";
import { sql } from "drizzle-orm";
import { selectable } from "@/app/ramadhan/undi/store";
import { db } from "@/db";
export async function GET(
	_: Request,
	{ params }: { params: Promise<{ slug: string }> },
) {
	const { slug } = await params;
	const [row] = await db.execute<{ name: string; state: string }>(
		sql`select name,state from institutions i where slug=${slug} and ${selectable}`,
	);
	if (!row && slug !== "_") return new Response(null, { status: 404 });
	return new ImageResponse(
		<div
			style={{
				display: "flex",
				flexDirection: "column",
				justifyContent: "space-between",
				padding: 80,
				width: "100%",
				height: "100%",
				background: "linear-gradient(125deg,#064e3b,#0f766e)",
				color: "white",
				fontSize: 36,
			}}
		>
			<div style={{ color: "#a7f3d0" }}>Sedekah.je • Ramadan 2027</div>
			<div style={{ fontSize: 72, fontWeight: 700 }}>
				{row ? row.name.slice(0, 90) : "30 Masjid, Pilihan Anda."}
			</div>
			<div>
				{row ? "Undi sekarang • " + row.state : "Undi hingga 31 Januari 2027"}
			</div>
		</div>,
		{ width: 1200, height: 630 },
	);
}
