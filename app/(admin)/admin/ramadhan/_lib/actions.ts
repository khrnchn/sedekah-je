"use server";

import { eq, sql } from "drizzle-orm";
import { revalidateTag, revalidatePath } from "next/cache";
import { sessionLock, freeze } from "@/app/ramadhan/undi/store";
import { db } from "@/db";
import {
	campaignAudit,
	prayerSchedule,
	votingSessions,
	ramadhanCampaigns,
} from "@/db/schema";
import { requireAdminSession } from "@/lib/auth-helpers";
import { campaignDate, validatePrayer } from "@/lib/ramadan-voting";
import { generate, replace, syncTimes, timetable, verify } from "./schedule";
import {
	computeFeaturedDate,
	type SaveCampaignInput,
	saveCampaignSchema,
} from "./validations";

export async function saveCampaign(
	input: SaveCampaignInput,
	confirmed = false,
) {
	const { session } = await requireAdminSession();
	const curatedBy = session.user.id;

	const parsed = saveCampaignSchema.safeParse(input);
	if (!parsed.success) {
		throw new Error(parsed.error.issues.map((e) => e.message).join(", "));
	}

	const { year, startDate, days } = parsed.data;

	// Filter to rows with institution assigned
	const rowsToInsert = days
		.filter(
			(d): d is typeof d & { institutionId: number } => d.institutionId != null,
		)
		.map((d) => ({
			year,
			dayNumber: d.dayNumber,
			featuredDate: new Date(computeFeaturedDate(startDate, d.dayNumber)),
			institutionId: d.institutionId,
			caption: d.caption ?? null,
			curatedBy,
		}));

	await db.transaction(async (tx) => {
		if (year === 2027) {
			if (
				confirmed !== true ||
				startDate !== campaignDate(1) ||
				new Set(days.map((d) => d.dayNumber)).size !== 30
			)
				throw new Error("Sahkan jadual");
			await replace(
				tx,
				await sessionLock(tx, true),
				curatedBy,
				rowsToInsert,
				"save",
			);
			return;
		}
		await tx.delete(ramadhanCampaigns).where(eq(ramadhanCampaigns.year, year));

		if (rowsToInsert.length > 0) {
			await tx.insert(ramadhanCampaigns).values(rowsToInsert);
		}
	});

	revalidatePath("/admin/ramadhan");
	revalidateTag("ramadhan-campaign", "max");
	return { success: true };
}

export async function control(form: FormData) {
	const actor = (await requireAdminSession()).session.user.id;
	const action = form.get("action");
	if (typeof action !== "string") throw new Error("Tindakan tidak sah");
	try {
		const times = action === "refresh" ? await timetable() : [];
		await freeze();
		await db.transaction(async (tx) => {
			const s = await sessionLock(tx, true);
			const update = (values: Partial<typeof votingSessions.$inferInsert>) =>
				tx
					.update(votingSessions)
					.set(values)
					.where(eq(votingSessions.year, 2027));
			if (action === "pause" || action === "resume")
				await update({ paused: action === "pause" });
			else if (action === "generate") {
				const duration = Number(form.get("duration"));
				if (
					!s.frozenAt ||
					form.get("confirm") !== "on" ||
					![29, 30].includes(duration)
				)
					throw new Error("Sahkan penjanaan selepas undian tamat");
				const [boundary] = await tx
					.select()
					.from(prayerSchedule)
					.where(eq(prayerSchedule.evening, campaignDate(19)));
				if (
					Date.now() >=
					(boundary?.maghrib.getTime() ??
						Date.parse(campaignDate(19) + "T18:00:00+08:00"))
				)
					throw new Error("Jadual telah dikunci");
				await generate(tx, s, actor, duration);
				return;
			} else if (action === "activate") {
				if (!s.generated) throw new Error("Jana kalendar dahulu");
				await verify(tx, true);
				await syncTimes(tx);
				await update({ active: true });
			} else if (action === "refresh" || action === "correct") {
				if (action === "correct") {
					const evening = form.get("evening");
					const time = form.get("time");
					if (
						typeof evening !== "string" ||
						typeof time !== "string" ||
						!/^2027-0[23]-\d{2}$/.test(evening) ||
						!/^\d{2}:\d{2}$/.test(time)
					)
						throw new Error("Waktu tidak sah");
					if (evening < campaignDate(0) || evening > campaignDate(30))
						throw new Error("Tarikh tidak sah");
					times.push(
						validatePrayer(
							evening,
							new Date(evening + "T" + time + ":00+08:00"),
						),
					);
				}
				const manual = action === "correct";
				await tx
					.insert(prayerSchedule)
					.values(times.map((t) => ({ ...t, manual })))
					.onConflictDoUpdate({
						target: prayerSchedule.evening,
						set: { maghrib: sql`excluded.maghrib`, manual },
						setWhere: sql`(not prayer_schedule.manual or ${manual}) and (not ${s.active} or prayer_schedule.maghrib>now())`,
					});
				await syncTimes(tx);
			} else throw new Error("Tindakan tidak sah");
			await tx
				.insert(campaignAudit)
				.values({ actor, action, details: { times } });
		});
		revalidatePath("/admin/ramadhan");
		return { ok: true, message: "Kempen dikemas kini." };
	} catch (error) {
		return {
			ok: false,
			message:
				error instanceof Error && error.message.length < 90
					? error.message
					: "Semak jadual dan cuba lagi.",
		};
	}
}
