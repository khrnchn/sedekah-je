"use server";

import { and, eq, sql, gte } from "drizzle-orm";
import { headers } from "next/headers";
import { auth } from "@/auth";
import { db } from "@/db";
import { suggestions, users } from "@/db/schema";
import { isSuggestionCategory } from "@/lib/suggestion-categories";

export async function submitSuggestion(value: string, category: string) {
	const session = await auth.api.getSession({ headers: await headers() });
	if (!session) return "Sila log masuk semula untuk menghantar cadangan.";
	if (!isSuggestionCategory(category)) return "Sila pilih kategori.";
	const userId = session.user.id;
	const message = typeof value === "string" ? value.trim() : "";
	if (!message || message.length > 1000)
		return "Sila tulis cadangan anda dalam 1 hingga 1,000 aksara.";
	return db.transaction(async (tx) => {
		// Serialize submissions from the same account across tabs and app instances.
		await tx.execute(
			sql`select pg_advisory_xact_lock(hashtext(${"suggestion:" + userId}))`,
		);
		const [user] = await tx
			.select({ active: users.isActive, banned: users.banned })
			.from(users)
			.where(eq(users.id, userId));
		if (!user?.active || user.banned)
			return "Akaun ini tidak boleh menghantar cadangan.";
		const recent = await tx
			.select({ message: suggestions.message })
			.from(suggestions)
			.where(
				and(
					eq(suggestions.userId, userId),
					gte(suggestions.createdAt, sql`now() - interval '1 hour'`),
				),
			)
			.limit(3);
		if (recent.length >= 3)
			return "Anda boleh menghantar tiga cadangan sejam. Sila cuba lagi kemudian.";
		if (recent.some((row) => row.message === message))
			return "Kami sudah menerima cadangan yang sama dalam tempoh sejam ini.";
		await tx.insert(suggestions).values({ userId, message, category });
		return null;
	});
}
