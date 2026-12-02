"use server";

import { and, eq, isNull, ne } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import { after } from "next/server";
import { institutionFormServerSchema } from "@/app/(user)/contribute/_lib/validations";
import { auth } from "@/auth";
import { db } from "@/db";
import { institutions } from "@/db/institutions";
import {
	invalidateReviewEvidence,
	resolvePendingEditLocation,
} from "@/lib/features/institution-review/pending-edit";
import { submissionVersion } from "@/lib/features/institution-review/submission-version";
import { syncQuestForInstitutions } from "@/lib/features/quest/sync";
import type { categories, states } from "@/lib/institution-constants";
import {
	geocodeInstitutionWithFallback,
	reverseGeocodeInstitution,
	reverseGeocodeWithGoogle,
} from "@/lib/integrations/geocode";
import { r2Storage } from "@/lib/integrations/r2-client";
import { logRejectedInstitutionUpdate } from "@/lib/integrations/telegram";
import { refreshInstitutionReviewCard } from "@/lib/integrations/telegram/review-bot";
import { decodeQrFromBuffer } from "@/lib/qr-decode";
import { isToyyibpay } from "@/lib/qr-utils";
import { findDuplicateQr } from "@/lib/queries/institution-duplicate";
import { getUserById } from "@/lib/queries/users";
import { slugify } from "@/lib/utils";

export type UpdateRejectedInstitutionResult =
	| { status: "success" }
	| { status: "error"; errors: Record<string, string[]> };

export type UpdatePendingInstitutionResult =
	| { status: "success"; version: string }
	| { status: "stale" }
	| { status: "error"; errors: Record<string, string[]> };

async function generateUniqueSlugForUpdate(
	name: string,
	excludeId: number,
): Promise<string> {
	const baseSlug = slugify(name);
	let slug = baseSlug;
	let counter = 1;

	while (true) {
		const [existing] = await db
			.select({ id: institutions.id })
			.from(institutions)
			.where(and(eq(institutions.slug, slug), ne(institutions.id, excludeId)))
			.limit(1);

		if (!existing) {
			return slug;
		}

		slug = `${baseSlug}-${counter}`;
		counter++;
	}
}

export async function updateRejectedInstitution(
	institutionId: number,
	formData: FormData,
): Promise<UpdateRejectedInstitutionResult> {
	const hdrs = await import("next/headers").then((m) => m.headers());
	const session = await auth.api.getSession({ headers: hdrs });

	if (!session?.user?.id) {
		return {
			status: "error",
			errors: {
				general: [
					"Anda mesti log masuk untuk mengemaskini. Sila log masuk dan cuba lagi.",
				],
			},
		};
	}

	const contributorId = session.user.id;
	const user = await getUserById(contributorId);

	if (!user) {
		return {
			status: "error",
			errors: {
				general: ["Pengguna tidak sah. Sila log masuk semula dan cuba lagi."],
			},
		};
	}

	const name = formData.get("name");
	if (!name || typeof name !== "string" || name.trim() === "") {
		return {
			status: "error",
			errors: { name: ["Nama institusi diperlukan"] },
		};
	}

	const [existing] = await db
		.select({
			id: institutions.id,
			name: institutions.name,
			slug: institutions.slug,
			status: institutions.status,
			contributorId: institutions.contributorId,
			qrImage: institutions.qrImage,
			qrContent: institutions.qrContent,
			category: institutions.category,
			state: institutions.state,
			city: institutions.city,
		})
		.from(institutions)
		.where(eq(institutions.id, institutionId))
		.limit(1);

	if (!existing) {
		return {
			status: "error",
			errors: { general: ["Institusi tidak dijumpai."] },
		};
	}

	if (existing.contributorId !== contributorId) {
		return {
			status: "error",
			errors: {
				general: ["Anda tidak dibenarkan mengemaskini institusi ini."],
			},
		};
	}

	if (existing.status !== "rejected") {
		return {
			status: "error",
			errors: {
				general: ["Hanya institusi yang ditolak boleh dikemaskini."],
			},
		};
	}

	let qrImageUrl: string | undefined = existing.qrImage ?? undefined;
	let qrContent: string | null = existing.qrContent;
	const qrImageFile = formData.get("qrImage") as File | null;

	if (qrImageFile && qrImageFile.size > 0) {
		const maxSizeBytes = 5 * 1024 * 1024; // 5MB
		if (qrImageFile.size > maxSizeBytes) {
			return {
				status: "error",
				errors: {
					qrImage: ["Saiz fail imej terlalu besar. Had maksimum adalah 5MB."],
				},
			};
		}

		if (!qrImageFile.type.startsWith("image/")) {
			return {
				status: "error",
				errors: { qrImage: ["Fail yang dimuat naik mestilah imej."] },
			};
		}

		const buffer = Buffer.from(await qrImageFile.arrayBuffer());

		// Same order as the submit path: decode on the server, check duplicates,
		// then upload. The client value is only a fallback for images sharp can't decode.
		const clientQrContent = formData.get("qrContent");
		qrContent =
			(await decodeQrFromBuffer(buffer)) ??
			(typeof clientQrContent === "string" && clientQrContent.trim()
				? clientQrContent.trim()
				: null);

		if (qrContent) {
			const [duplicate] = await db
				.select({ id: institutions.id })
				.from(institutions)
				.where(
					and(
						eq(institutions.qrContent, qrContent),
						ne(institutions.id, institutionId),
					),
				)
				.limit(1);
			if (duplicate) {
				return {
					status: "error",
					errors: {
						qrImage: [
							"QR code ini telah pun wujud dalam sistem. Sila semak semula.",
						],
					},
				};
			}
		}

		try {
			qrImageUrl = await r2Storage.uploadFile(buffer);
		} catch (uploadError) {
			console.error("Failed to upload QR image to R2:", uploadError);
			return {
				status: "error",
				errors: { qrImage: ["Gagal memuat naik imej QR. Sila cuba lagi."] },
			};
		}
	}

	const newSlug = await generateUniqueSlugForUpdate(name.trim(), institutionId);

	try {
		await db.transaction(async (tx) => {
			await tx
				.update(institutions)
				.set({
					name: name.trim(),
					slug: newSlug,
					qrImage: qrImageUrl,
					qrContent,
					supportedPayment: [isToyyibpay(qrContent) ? "toyyibpay" : "duitnow"],
					status: "pending",
					adminNotes: null,
					reviewedBy: null,
					reviewedAt: null,
					updatedAt: new Date(),
				})
				.where(eq(institutions.id, institutionId));
			await syncQuestForInstitutions(tx, [institutionId]);
		});

		try {
			await logRejectedInstitutionUpdate({
				institutionId: institutionId.toString(),
				institutionName: name.trim(),
				category: existing.category ?? "unknown",
				state: existing.state,
				city: existing.city,
				contributorName: user.name || "Unknown",
				contributorEmail: user.email ?? "N/A",
				previousName: existing.name,
			});
		} catch (telegramError) {
			console.error(
				"Failed to log rejected institution update to Telegram:",
				telegramError,
			);
		}

		revalidateTag(`user-contributions:${contributorId}`, "max");
		revalidateTag("user-contributions", "max");
		revalidatePath("/my-contributions", "page");
		revalidatePath("/admin/institutions/pending", "page");
		revalidateTag("institutions-count", "max");
		revalidateTag("pending-institutions", "max");
		revalidateTag("quest-mosques", "max");

		return { status: "success" };
	} catch (error) {
		console.error("Failed to update rejected institution:", error);
		return {
			status: "error",
			errors: {
				general: [
					"Gagal mengemaskini submission. Sila cuba lagi atau hubungi kami.",
				],
			},
		};
	}
}

const DUPLICATE_QR_MESSAGE =
	"QR code ini telah pun wujud dalam sistem. Sila semak semula.";

class StalePendingEditError extends Error {}

function parseSubmittedCoords(formData: FormData): [number, number] | null {
	const lat = formData.get("lat");
	const lon = formData.get("lon");
	if (typeof lat !== "string" || typeof lon !== "string") return null;
	const latStr = lat.trim();
	const lonStr = lon.trim();
	if (!latStr || !lonStr) return null;

	const latNum = Number.parseFloat(latStr);
	const lonNum = Number.parseFloat(lonStr);
	if (
		!Number.isFinite(latNum) ||
		!Number.isFinite(lonNum) ||
		latNum < -90 ||
		latNum > 90 ||
		lonNum < -180 ||
		lonNum > 180
	) {
		return null;
	}
	return [latNum, lonNum];
}

function normalizeSocialMedia(input: {
	facebook?: string;
	instagram?: string;
	website?: string;
}) {
	const socialMedia = {
		facebook: input.facebook?.trim() || undefined,
		instagram: input.instagram?.trim() || undefined,
		website: input.website?.trim() || undefined,
	};
	return socialMedia.facebook || socialMedia.instagram || socialMedia.website
		? socialMedia
		: null;
}

/**
 * Contributor edit for a submission that is still pending. It keeps the same
 * row (id, owner, submission date) and only replaces the details, so editing
 * doesn't consume another daily submission slot. The expected version makes a
 * save fail if a reviewer or another tab changed the submission meanwhile.
 */
export async function updatePendingInstitution(
	institutionId: number,
	expectedVersion: string,
	formData: FormData,
): Promise<UpdatePendingInstitutionResult> {
	const hdrs = await import("next/headers").then((m) => m.headers());
	const session = await auth.api.getSession({ headers: hdrs });

	if (!session?.user?.id) {
		return {
			status: "error",
			errors: {
				general: [
					"Anda mesti log masuk untuk mengemaskini. Sila log masuk dan cuba lagi.",
				],
			},
		};
	}

	if (!Number.isSafeInteger(institutionId) || institutionId <= 0) {
		return { status: "error", errors: { general: ["Institusi tidak sah."] } };
	}

	const contributorId = session.user.id;
	const user = await getUserById(contributorId);
	if (!user) {
		return {
			status: "error",
			errors: {
				general: ["Pengguna tidak sah. Sila log masuk semula dan cuba lagi."],
			},
		};
	}

	const [existing] = await db
		.select()
		.from(institutions)
		.where(eq(institutions.id, institutionId))
		.limit(1);

	if (!existing) {
		return {
			status: "error",
			errors: { general: ["Institusi tidak dijumpai."] },
		};
	}
	if (existing.contributorId !== contributorId) {
		return {
			status: "error",
			errors: {
				general: ["Anda tidak dibenarkan mengemaskini institusi ini."],
			},
		};
	}
	if (existing.status !== "pending") {
		return {
			status: "error",
			errors: {
				general: ["Hanya submission yang masih pending boleh dikemaskini."],
			},
		};
	}
	if (submissionVersion(existing) !== expectedVersion) {
		return { status: "stale" };
	}

	const socialMedia = normalizeSocialMedia({
		facebook:
			typeof formData.get("facebook") === "string"
				? (formData.get("facebook") as string)
				: undefined,
		instagram:
			typeof formData.get("instagram") === "string"
				? (formData.get("instagram") as string)
				: undefined,
		website:
			typeof formData.get("website") === "string"
				? (formData.get("website") as string)
				: undefined,
	});
	const submittedCoords = parseSubmittedCoords(formData);

	const parsed = institutionFormServerSchema.safeParse({
		name:
			typeof formData.get("name") === "string"
				? (formData.get("name") as string).trim()
				: formData.get("name"),
		category: formData.get("category"),
		state: formData.get("state"),
		city:
			typeof formData.get("city") === "string"
				? (formData.get("city") as string).trim()
				: formData.get("city"),
		address:
			typeof formData.get("address") === "string"
				? (formData.get("address") as string).trim()
				: undefined,
		contributorRemarks: formData.get("contributorRemarks") ?? undefined,
		sourceUrl: formData.get("sourceUrl") ?? undefined,
		socialMedia: socialMedia ?? undefined,
		coords: submittedCoords ?? undefined,
	});

	if (!parsed.success) {
		const errors: Record<string, string[]> = {};
		for (const [key, messages] of Object.entries(
			parsed.error.flatten().fieldErrors,
		)) {
			if (messages && messages.length > 0) errors[key] = messages;
		}
		return { status: "error", errors };
	}

	const nextName = parsed.data.name.trim();
	const nextCity = parsed.data.city.trim();
	const address =
		parsed.data.address === undefined
			? existing.address
			: parsed.data.address?.trim() || null;
	const contributorRemarks =
		parsed.data.contributorRemarks === undefined
			? existing.contributorRemarks
			: parsed.data.contributorRemarks?.trim() || null;
	const sourceUrl =
		parsed.data.sourceUrl === undefined
			? existing.sourceUrl
			: parsed.data.sourceUrl?.trim() || null;

	const location = resolvePendingEditLocation({
		existing,
		submitted: {
			name: nextName,
			city: nextCity,
			state: parsed.data.state,
			coords: submittedCoords,
		},
	});

	let qrImage: string | null = existing.qrImage;
	let qrContent: string | null = existing.qrContent;
	let supportedPayment = existing.supportedPayment;
	let uploadedReplacement: string | null = null;

	const qrFileEntry = formData.get("qrImage");
	const qrImageFile =
		qrFileEntry instanceof File && qrFileEntry.size > 0 ? qrFileEntry : null;

	if (qrImageFile) {
		const maxSizeBytes = 5 * 1024 * 1024; // 5MB
		if (qrImageFile.size > maxSizeBytes) {
			return {
				status: "error",
				errors: {
					qrImage: ["Saiz fail imej terlalu besar. Had maksimum adalah 5MB."],
				},
			};
		}
		if (!qrImageFile.type.startsWith("image/")) {
			return {
				status: "error",
				errors: { qrImage: ["Fail yang dimuat naik mestilah imej."] },
			};
		}

		let buffer: Buffer;
		try {
			buffer = Buffer.from(await qrImageFile.arrayBuffer());
			const clientQrContent = formData.get("qrContent");
			qrContent =
				(await decodeQrFromBuffer(buffer)) ??
				(typeof clientQrContent === "string" && clientQrContent.trim()
					? clientQrContent.trim()
					: null);
		} catch (error) {
			console.error("Failed to process replacement QR:", error);
			return {
				status: "error",
				errors: {
					qrImage: ["Berlaku ralat semasa memproses imej QR. Sila cuba lagi."],
				},
			};
		}

		if (qrContent) {
			const duplicate = await findDuplicateQr(
				qrContent,
				{ kind: "session", id: contributorId },
				{ excludeInstitutionId: institutionId },
			);
			if (duplicate) {
				return {
					status: "error",
					errors: { qrImage: [DUPLICATE_QR_MESSAGE] },
				};
			}
		}

		try {
			qrImage = await r2Storage.uploadFile(buffer);
			uploadedReplacement = qrImage;
			supportedPayment = [isToyyibpay(qrContent) ? "toyyibpay" : "duitnow"];
		} catch (uploadError) {
			console.error("Failed to upload QR image to R2:", uploadError);
			return {
				status: "error",
				errors: { qrImage: ["Gagal memuat naik imej QR. Sila cuba lagi."] },
			};
		}
	}

	const newSlug = await generateUniqueSlugForUpdate(nextName, institutionId);
	const reviewMetadata = invalidateReviewEvidence(existing.reviewMetadata);

	let writtenAt: Date | null = null;
	try {
		await db.transaction(async (tx) => {
			const [current] = await tx
				.select()
				.from(institutions)
				.where(eq(institutions.id, institutionId))
				.for("update");

			if (
				!current ||
				current.contributorId !== contributorId ||
				current.status !== "pending" ||
				submissionVersion(current) !== expectedVersion
			) {
				throw new StalePendingEditError();
			}

			const [updated] = await tx
				.update(institutions)
				.set({
					name: nextName,
					slug: newSlug,
					category: parsed.data.category as (typeof categories)[number],
					state: parsed.data.state as (typeof states)[number],
					city: nextCity,
					address,
					coords: location.coords,
					qrImage,
					qrContent,
					supportedPayment,
					socialMedia,
					contributorRemarks,
					sourceUrl,
					reviewMetadata,
				})
				.where(
					and(
						eq(institutions.id, institutionId),
						eq(institutions.status, "pending"),
					),
				)
				.returning({ updatedAt: institutions.updatedAt });

			if (!updated) throw new StalePendingEditError();
			writtenAt = updated.updatedAt ?? new Date();
			await syncQuestForInstitutions(tx, [institutionId]);
		});
	} catch (error) {
		if (uploadedReplacement) {
			await r2Storage.deleteFile(uploadedReplacement).catch((cleanupError) => {
				console.error("Failed to clean up replacement QR:", cleanupError);
			});
		}
		if (error instanceof StalePendingEditError) return { status: "stale" };
		console.error("Failed to update pending institution:", error);
		return {
			status: "error",
			errors: {
				general: [
					"Gagal mengemaskini submission. Sila cuba lagi atau hubungi kami.",
				],
			},
		};
	}

	const version = submissionVersion({
		name: nextName,
		category: parsed.data.category,
		state: parsed.data.state,
		city: nextCity,
		address,
		coords: location.coords,
		qrImage,
		qrContent,
		supportedPayment,
		socialMedia,
		contributorRemarks,
		sourceUrl,
	});

	revalidateTag(`user-contributions:${contributorId}`, "max");
	revalidateTag("user-contributions", "max");
	revalidatePath("/my-contributions", "page");
	revalidatePath("/admin/institutions/pending", "page");
	revalidatePath(`/admin/institutions/pending/${institutionId}`, "page");
	revalidateTag("institutions-count", "max");
	revalidateTag("pending-institutions", "max");
	revalidateTag("quest-mosques", "max");

	const geocodeAfterSave = async () => {
		if (location.shouldGeocode && writtenAt) {
			try {
				const [current] = await db
					.select()
					.from(institutions)
					.where(eq(institutions.id, institutionId))
					.limit(1);

				// A newer contributor edit (or a review) wins over slow geocoding.
				if (
					!current ||
					current.status !== "pending" ||
					submissionVersion(current) !== version ||
					current.coords !== null
				) {
					// Still refresh below so the review card shows the saved edit.
				} else {
					const geocoded = await geocodeInstitutionWithFallback(
						nextName,
						nextCity,
						parsed.data.state,
					);
					let addressLine: string | null = null;
					if (geocoded && !current.address) {
						addressLine =
							(await reverseGeocodeWithGoogle(geocoded[0], geocoded[1])) ??
							(await reverseGeocodeInstitution(geocoded[0], geocoded[1]))
								?.addressLine ??
							null;
					}

					const enrichment: Partial<typeof institutions.$inferInsert> = {};
					if (geocoded) enrichment.coords = geocoded;
					if (!current.address && addressLine) enrichment.address = addressLine;

					if (Object.keys(enrichment).length > 0) {
						await db
							.update(institutions)
							.set(enrichment)
							.where(
								and(
									eq(institutions.id, institutionId),
									eq(institutions.status, "pending"),
									isNull(institutions.coords),
								),
							);
						revalidateTag("pending-institutions", "max");
					}
				}
			} catch (error) {
				console.error("Failed to geocode edited institution:", error);
			}
		}

		try {
			await refreshInstitutionReviewCard(institutionId);
		} catch (telegramError) {
			console.error(
				"Failed to refresh Telegram review card after edit:",
				telegramError,
			);
		}
	};

	try {
		after(geocodeAfterSave);
	} catch {
		void geocodeAfterSave();
	}

	return { status: "success", version };
}
