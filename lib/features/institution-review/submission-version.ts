import { createHash } from "node:crypto";

/**
 * Fields a contributor can change through the contribution form. The version is
 * deliberately limited to those fields so background metadata writes (analysis,
 * card bindings, review history) do not make an open form stale.
 */
export type SubmissionVersionRecord = {
	name: string;
	category: string;
	state: string;
	city: string;
	address: string | null;
	coords: [number, number] | null;
	qrImage: string | null;
	qrContent: string | null;
	supportedPayment: string[] | null;
	socialMedia: {
		facebook?: string;
		instagram?: string;
		website?: string;
	} | null;
	contributorRemarks: string | null;
	sourceUrl: string | null;
};

export const STALE_SUBMISSION_MESSAGE =
	"Submission changed since it was loaded. Reload to see the latest version.";

export const STALE_SUBMISSION_MESSAGE_MS =
	"Submission ini telah berubah sejak dibuka. Sila muat semula untuk melihat versi terkini.";

function normalizedSocialMedia(
	socialMedia: SubmissionVersionRecord["socialMedia"],
) {
	if (!socialMedia) return null;
	const normalized = {
		facebook: socialMedia.facebook ?? null,
		instagram: socialMedia.instagram ?? null,
		website: socialMedia.website ?? null,
	};
	return normalized.facebook || normalized.instagram || normalized.website
		? normalized
		: null;
}

export function submissionVersion(row: SubmissionVersionRecord): string {
	return createHash("sha256")
		.update(
			JSON.stringify([
				row.name,
				row.category,
				row.state,
				row.city,
				row.address,
				row.coords,
				row.qrImage,
				row.qrContent,
				row.supportedPayment,
				normalizedSocialMedia(row.socialMedia),
				row.contributorRemarks,
				row.sourceUrl,
			]),
		)
		.digest("hex");
}
