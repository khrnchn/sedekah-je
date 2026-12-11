"use server";

import { count, eq } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import { db } from "@/db";
import { users } from "@/db/schema";
import { AdminAuthError, requireAdminSession } from "@/lib/auth-helpers";
import { getAuthClient } from "./client";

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

async function isLastAdmin(userId: string, sessionUserId: string) {
	const [admins] = await db
		.select({ count: count() })
		.from(users)
		.where(eq(users.role, "admin"));

	return (admins?.count ?? 0) === 1 && sessionUserId === userId;
}

export async function setUserRole(userId: string, role: UserRole) {
	try {
		const { session } = await requireAdminSession();
		const authClient = await getAuthClient();

		if (role === "user" && (await isLastAdmin(userId, session.user.id))) {
			return {
				success: false as const,
				error:
					"Cannot remove admin role from yourself as you are the last admin user",
			};
		}

		const result = await authClient.admin.setRole({ userId, role });
		if (result.error) throw result.error;
		revalidateUser(userId);
		return { success: true as const };
	} catch (error) {
		return errorResult(error, "set user role");
	}
}

export async function removeAdminRole(userId: string) {
	return setUserRole(userId, "user");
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
