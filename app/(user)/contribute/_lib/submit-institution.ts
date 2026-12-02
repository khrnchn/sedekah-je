"use server";

import { and, eq, isNull, or } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import { headers } from "next/headers";
import { after } from "next/server";
import { auth } from "@/auth";
import { db } from "@/db";
import { institutions } from "@/db/institutions";
import type { categories, states } from "@/lib/institution-constants";
import {
	geocodeInstitutionWithFallback,
	reverseGeocodeInstitution,
	reverseGeocodeWithGoogle,
} from "@/lib/integrations/geocode";
import { r2Storage } from "@/lib/integrations/r2-client";
import { logInstitutionSubmissionFailure } from "@/lib/integrations/telegram";
import { notifyInstitutionSubmission } from "@/lib/integrations/telegram/review-bot";
import { decodeQrFromBuffer } from "@/lib/qr-decode";
import { isToyyibpay } from "@/lib/qr-utils";
import {
	type ExistingInstitution,
	findDuplicateQr,
} from "@/lib/queries/institution-duplicate";
import {
	checkSubmissionRateLimit,
	SUBMISSIONS_PER_DAY,
} from "@/lib/queries/institution-submission-limit";
import { getUserById } from "@/lib/queries/users";
import { slugify } from "@/lib/utils";
import { institutionFormServerSchema } from "./validations";

export type SubmitInstitutionFormState =
	| { status: "idle" }
	| { status: "success" }
	| {
			status: "error";
			errors: Record<string, string[]>;
			cooldownEndsAt?: string;
			code?: "duplicate_qr";
			existingInstitution?: ExistingInstitution;
	  };

type DuplicateQrState = Extract<
	SubmitInstitutionFormState,
	{ status: "error" }
>;

const DUPLICATE_QR_MESSAGE =
	"QR code ini telah pun wujud dalam sistem. Sila semak semula.";

// Helper function to generate a unique slug
async function generateUniqueSlug(name: string): Promise<string> {
	const baseSlug = slugify(name);
	let slug = baseSlug;
	let counter = 1;

	// Check if slug already exists
	while (true) {
		const [existing] = await db
			.select({ id: institutions.id })
			.from(institutions)
			.where(eq(institutions.slug, slug))
			.limit(1);

		if (!existing) {
			return slug;
		}

		// If slug exists, append counter
		slug = `${baseSlug}-${counter}`;
		counter++;
	}
}

export async function submitInstitution(
	_prevState: SubmitInstitutionFormState | undefined,
	formData: FormData,
): Promise<SubmitInstitutionFormState> {
	// --- Authentication check (server-side, not client-submitted)
	const hdrs = await headers();
	const session = await auth.api.getSession({ headers: hdrs });
	if (!session?.user?.id) {
		return {
			status: "error",
			errors: {
				general: [
					"Anda mesti log masuk untuk menghantar submission. Sila log masuk dan cuba lagi.",
				],
			},
		};
	}

	const contributorId = session.user.id;

	// --- Validate user exists
	const user = await getUserById(contributorId);
	if (!user) {
		return {
			status: "error",
			errors: {
				general: ["Pengguna tidak sah. Sila log masuk semula dan cuba lagi."],
			},
		};
	}

	// --- Extract raw values (contributorId comes from session, not form data)
	const rawFromForm = {
		name:
			typeof formData.get("name") === "string"
				? formData.get("name")?.toString().trim()
				: formData.get("name"),
		category: formData.get("category"),
		state: formData.get("state"),
		city:
			typeof formData.get("city") === "string"
				? formData.get("city")?.toString().trim()
				: formData.get("city"),
		address:
			typeof formData.get("address") === "string"
				? formData.get("address")?.toString().trim()
				: formData.get("address"),
		contributorRemarks: formData.get("contributorRemarks"),
		sourceUrl: formData.get("sourceUrl"),
		contributorId,
		qrContent: formData.get("qrContent"),
	};

	// --- Rate limit check
	const rateLimit = await checkSubmissionRateLimit(
		contributorId,
		user.role === "admin",
	);
	if (rateLimit.limited) {
		return {
			status: "error",
			errors: {
				general: [
					`Anda telah mencapai had ${SUBMISSIONS_PER_DAY} submission dalam tempoh 24 jam. Terima kasih!`,
				],
			},
			cooldownEndsAt: rateLimit.cooldownEndsAt.toISOString(),
		};
	}

	// --- Require QR image
	const qrImageFile = formData.get("qrImage") as File | null;
	if (!qrImageFile || qrImageFile.size === 0) {
		return {
			status: "error",
			errors: {
				qrImage: ["Gambar kod QR diperlukan."],
			},
		};
	}

	const socialMedia = {
		facebook: formData.get("facebook") || undefined,
		instagram: formData.get("instagram") || undefined,
		website: formData.get("website") || undefined,
	};

	let coords: [number, number] | undefined;
	const lat = formData.get("lat");
	const lon = formData.get("lon");

	// Only process coordinates if both are provided and not empty strings
	if (lat && lon && typeof lat === "string" && typeof lon === "string") {
		const latStr = lat.trim();
		const lonStr = lon.trim();

		if (latStr !== "" && lonStr !== "") {
			const latNum = Number.parseFloat(latStr);
			const lonNum = Number.parseFloat(lonStr);

			// Validate that both are valid numbers within proper ranges
			if (
				!Number.isNaN(latNum) &&
				Number.isFinite(latNum) &&
				latNum >= -90 &&
				latNum <= 90 &&
				!Number.isNaN(lonNum) &&
				Number.isFinite(lonNum) &&
				lonNum >= -180 &&
				lonNum <= 180
			) {
				coords = [latNum, lonNum];
			}
		}
	}

	const parsed = institutionFormServerSchema.safeParse({
		...rawFromForm,
		socialMedia,
		coords,
	});

	if (!parsed.success) {
		return {
			status: "error",
			errors: parsed.error.flatten().fieldErrors,
		};
	}

	// --- Handle QR image upload + server-side QR extraction
	let qrImageUrl: string | undefined;
	let qrContent: string | null = null;
	let qrBuffer: Buffer | undefined;

	try {
		if (qrImageFile && qrImageFile.size > 0) {
			// Validate file size (5MB limit)
			const maxSizeBytes = 5 * 1024 * 1024; // 5MB
			if (qrImageFile.size > maxSizeBytes) {
				return {
					status: "error",
					errors: {
						qrImage: ["Saiz fail imej terlalu besar. Had maksimum adalah 5MB."],
					},
				};
			}

			// Validate file type
			if (!qrImageFile.type.startsWith("image/")) {
				return {
					status: "error",
					errors: {
						qrImage: ["Fail yang dimuat naik mestilah imej."],
					},
				};
			}

			const arrayBuffer = await qrImageFile.arrayBuffer();
			qrBuffer = Buffer.from(arrayBuffer);

			// Server-side QR extraction (more reliable than browser-side canvas decode)
			qrContent = await decodeQrFromBuffer(qrBuffer);

			// Fall back to client-provided value if server extraction fails
			if (!qrContent) {
				const clientQrContent = formData.get("qrContent") as string | null;
				if (clientQrContent?.trim()) {
					qrContent = clientQrContent.trim();
				}
			}
		}
	} catch (error) {
		console.error("Error handling QR image processing:", error);

		return {
			status: "error",
			errors: {
				qrImage: ["Berlaku ralat semasa memproses imej QR. Sila cuba lagi."],
			},
		};
	}

	// --- Duplicate QR check (before R2 upload to avoid orphaned objects)
	if (qrContent) {
		const duplicate = await findDuplicateQr(qrContent, {
			kind: "session",
			id: contributorId,
		});

		if (duplicate) {
			return {
				status: "error",
				code: "duplicate_qr",
				...duplicate,
				errors: { general: [DUPLICATE_QR_MESSAGE] },
			};
		}
	}

	// --- Upload to R2 (only after duplicate check passes)
	if (qrBuffer && qrImageFile) {
		try {
			qrImageUrl = await r2Storage.uploadFile(qrBuffer);
		} catch (uploadError) {
			console.error("Failed to upload QR image to R2:", uploadError);

			// Log to Telegram with error details
			try {
				await logInstitutionSubmissionFailure({
					error:
						uploadError instanceof Error
							? uploadError.message
							: String(uploadError),
					institutionName: parsed.data.name,
					category: parsed.data.category,
					state: parsed.data.state,
					city: parsed.data.city,
					contributorName: user?.name || undefined,
					contributorEmail: user?.email,
					errorType: "R2 image upload failure",
				});
			} catch (telegramError) {
				console.error(
					"Failed to log upload failure to Telegram:",
					telegramError,
				);
			}

			return {
				status: "error",
				errors: {
					qrImage: ["Gagal memuat naik imej QR. Sila cuba lagi."],
				},
			};
		}
	}

	try {
		const slug = await generateUniqueSlug(parsed.data.name);
		const [{ id: newId }] = await db
			.insert(institutions)
			.values({
				...parsed.data,
				slug,
				// Safe: the server schema refines these to the allowed values.
				category: parsed.data.category as (typeof categories)[number],
				state: parsed.data.state as (typeof states)[number],
				coords,
				qrImage: qrImageUrl,
				qrContent: qrContent || null,
				contributorId,
				status: "pending",
				supportedPayment: [isToyyibpay(qrContent) ? "toyyibpay" : "duitnow"],
			})
			.returning({ id: institutions.id });

		// Geocoding can take seconds and the contributor doesn't need it, so it
		// runs after the response. The review card is sent last so it includes it.
		const enrichAndNotify = async () => {
			try {
				let finalCoords = coords;
				if (!finalCoords) {
					const geocoded = await geocodeInstitutionWithFallback(
						parsed.data.name,
						parsed.data.city,
						parsed.data.state,
					);
					if (geocoded) finalCoords = geocoded;
					else console.error("Geocoding failed");
				}

				let address = parsed.data.address;
				if (!address && finalCoords) {
					address =
						(await reverseGeocodeWithGoogle(finalCoords[0], finalCoords[1])) ??
						// Nominatim fallback when the Google API key is missing or fails
						(await reverseGeocodeInstitution(finalCoords[0], finalCoords[1]))
							?.addressLine;
				}

				// Only fill fields that are still empty, so an admin correction made
				// while geocoding ran is not overwritten.
				if (!coords && finalCoords) {
					await db
						.update(institutions)
						.set({ coords: finalCoords })
						.where(
							and(eq(institutions.id, newId), isNull(institutions.coords)),
						);
				}
				if (!parsed.data.address && address) {
					await db
						.update(institutions)
						.set({ address })
						.where(
							and(
								eq(institutions.id, newId),
								or(isNull(institutions.address), eq(institutions.address, "")),
							),
						);
				}
				// The pending queue may have cached the row before enrichment.
				revalidateTag("pending-institutions", "max");
			} catch (error) {
				console.error("Failed to geocode new institution:", error);
			}

			try {
				await notifyInstitutionSubmission(newId);
			} catch (telegramError) {
				console.error(
					"Failed to log new institution to Telegram:",
					telegramError,
				);
			}
		};
		try {
			after(enrichAndNotify);
		} catch {
			void enrichAndNotify();
		}

		// Revalidate paths to show the new submission.
		// Route groups are not part of the public pathname.
		revalidatePath("/my-contributions", "page");
		revalidatePath("/admin/institutions/pending", "page");
		revalidateTag("institutions-count", "max");
		revalidateTag("pending-institutions", "max");
		revalidateTag(`user-contributions:${contributorId}`, "max");

		return { status: "success" };
	} catch (error) {
		console.error("Failed to insert institution:", error);

		// Log to Telegram with error details
		try {
			await logInstitutionSubmissionFailure({
				error: error instanceof Error ? error.message : String(error),
				institutionName: parsed?.data?.name,
				category: parsed?.data?.category,
				state: parsed?.data?.state,
				city: parsed?.data?.city,
				contributorName: user?.name || undefined,
				contributorEmail: user?.email,
				errorType: "Database insertion failure",
			});
		} catch (telegramError) {
			console.error(
				"Failed to log submission failure to Telegram:",
				telegramError,
			);
		}

		return {
			status: "error",
			errors: {
				general: [
					"Gagal menyimpan submission anda. Sila cuba lagi atau hubungi kami.",
				],
			},
		};
	}
}

// Lets the form flag a known QR right after upload, before the user fills the
// rest. Same disclosure rules as the submit path via findDuplicateQr.
export async function checkQrDuplicate(
	qrContent: string,
	excludeInstitutionId?: number,
): Promise<DuplicateQrState | null> {
	const hdrs = await headers();
	const session = await auth.api.getSession({ headers: hdrs });
	const trimmed = qrContent.trim();
	if (!session?.user?.id || !trimmed) return null;

	const duplicate = await findDuplicateQr(
		trimmed,
		{
			kind: "session",
			id: session.user.id,
		},
		excludeInstitutionId ? { excludeInstitutionId } : {},
	);
	if (!duplicate) return null;

	return {
		status: "error",
		code: "duplicate_qr",
		...duplicate,
		errors: { general: [DUPLICATE_QR_MESSAGE] },
	};
}

export type ContributionCooldownResult =
	| { inCooldown: false }
	| { inCooldown: true; cooldownEndsAt: string };

export async function getContributionCooldown(): Promise<ContributionCooldownResult | null> {
	const hdrs = await headers();
	const session = await auth.api.getSession({ headers: hdrs });

	if (!session?.user?.id) {
		return null;
	}

	const userId = session.user.id;
	const user = await getUserById(userId);
	if (!user || user.role === "admin") {
		return { inCooldown: false };
	}

	const rateLimit = await checkSubmissionRateLimit(userId, false);
	if (!rateLimit.limited) {
		return { inCooldown: false };
	}

	return {
		inCooldown: true,
		cooldownEndsAt: rateLimit.cooldownEndsAt.toISOString(),
	};
}
