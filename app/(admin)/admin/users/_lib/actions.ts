"use server";

import { count, eq, sql } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import { db } from "@/db";
import { users } from "@/db/schema";
import { AdminAuthError, requireAdminSession } from "@/lib/auth-helpers";

export type UserRole = "user" | "admin";

function revalidateUser(userId: string) {
	revalidatePath("/admin/users");
	revalidatePath(`/admin/users/${userId}`);
	revalidateTag("users-data", "max");
	revalidateTag(`user-role-${userId}`, "max");
	revalidateTag(`user-${userId}`, "max");
}

function errorResult(error: unknown, action: string) {
	if (error instanceof AdminAuthError) {
		return { success: false as const, error: "Unauthorized" };
	}
	console.error(`Failed to ${action}:`, error);
	const errorMessage =
		error instanceof Error ? error.message : "An unknown error occurred";
	return { success: false as const, error: errorMessage };
}

export async function setUserRole(userId: string, role: UserRole) {
	try {
		await requireAdminSession();
		const removesLastAdmin = await db.transaction(async (tx) => {
			await tx.execute(
				sql`select pg_advisory_xact_lock(hashtext('admin-role-changes'))`,
			);
			if (role === "user") {
				const [target] = await tx
					.select({ role: users.role })
					.from(users)
					.where(eq(users.id, userId));
				if (target?.role === "admin") {
					const [admins] = await tx
						.select({ count: count() })
						.from(users)
						.where(eq(users.role, "admin"));
					if ((admins?.count ?? 0) <= 1) return true;
				}
			}
			await tx.update(users).set({ role }).where(eq(users.id, userId));
			return false;
		});
		if (removesLastAdmin)
			return {
				success: false as const,
				error: "Cannot remove the last admin user",
			};
		revalidateUser(userId);
		return { success: true as const };
	} catch (error) {
		return errorResult(error, "set user role");
	}
}

export async function resetUserOnboardingTour(userId: string) {
	try {
		await requireAdminSession();

		await db
			.update(users)
			.set({
				onboardingTourState: "not_started",
				onboardingTourCurrentRoute: null,
				onboardingTourCurrentStep: null,
				onboardingTourStartedAt: null,
				onboardingTourCompletedAt: null,
				onboardingTourSkippedAt: null,
			})
			.where(eq(users.id, userId));

		revalidateUser(userId);
		return { success: true as const };
	} catch (error) {
		return errorResult(error, "reset onboarding tour");
	}
}
