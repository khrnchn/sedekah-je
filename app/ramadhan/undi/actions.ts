"use server";
import { createHmac } from "node:crypto";
import { sql } from "drizzle-orm";
import { headers } from "next/headers";
import { auth } from "@/auth";
import { db } from "@/db";
import { campaignEvents } from "@/db/schema";
import { platforms } from "@/lib/ramadan-voting";
import { board, changeVote, selectable } from "./store";

async function viewer() {
	return (
		(await auth.api.getSession({ headers: await headers() }))?.user.id ?? null
	);
}
function digest(value: string) {
	return createHmac("sha256", process.env.BETTER_AUTH_SECRET!)
		.update("ramadan2027:" + value)
		.digest("hex");
}
export async function refreshBoard() {
	return board(await viewer());
}
export async function vote(id: number, remove: boolean, token: string) {
	const user = await viewer();
	if (
		!user ||
		!Number.isSafeInteger(id) ||
		typeof remove !== "boolean" ||
		typeof token !== "string"
	)
		return null;
	return changeVote(user, id, remove, digest(token));
}
export async function record(
	id: number,
	kind: "share" | "visit",
	platform: string,
	token: string,
) {
	if (
		!Number.isSafeInteger(id) ||
		!["share", "visit"].includes(kind) ||
		!platforms.includes(platform) ||
		typeof token !== "string" ||
		!/^[a-f0-9-]{36}$/.test(token)
	)
		return false;
	const h = await headers();
	const network = digest(
		h.get("cf-connecting-ip") ||
			h.get("x-forwarded-for")?.split(",").at(-1)?.trim() ||
			"local",
	);
	const browser = digest(token);
	return db.transaction(async (tx) => {
		for (const key of [network, browser])
			await tx.execute(
				sql`select pg_advisory_xact_lock(hashtextextended(${key},2027))`,
			);
		const [allowed] =
			await tx.execute(sql`select id from institutions i where id=${id} and ${selectable}
 and (select count(*) from campaign_events where network=${network} and at>now()-interval '1 minute')<60
 and (select count(*) from campaign_events where browser=${browser} and at>now()-interval '1 minute')<12
 and not exists(select from campaign_events where year=2027 and browser=${browser} and mosque=${id} and kind=${kind} and at>now()-interval '10 minutes')`);
		if (!allowed) return false;
		await tx
			.insert(campaignEvents)
			.values({ year: 2027, mosque: id, kind, platform, browser, network });
		return true;
	});
}
