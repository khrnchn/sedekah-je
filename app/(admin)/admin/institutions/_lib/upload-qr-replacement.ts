"use server";

import { revalidatePath, updateTag } from "next/cache";
import sharp from "sharp";
import { requireAdminSession } from "@/lib/auth-helpers";
import { STALE_SUBMISSION_MESSAGE } from "@/lib/features/institution-review/submission-version-messages";
import { r2Storage } from "@/lib/integrations/r2-client";
import { decodeQrFromBuffer } from "@/lib/qr-decode";
import { updateInstitutionByAdmin } from "./actions";
import { getQrContentDuplicate } from "./queries";

async function readReplacement(data: FormData) {
	const file = data.get("qrImage");
	if (!(file instanceof File) || !file.size || file.size > 4 * 1024 * 1024) {
		return { error: "Choose a JPG, PNG or WebP image up to 4 MB." } as const;
	}
	const buffer = Buffer.from(await file.arrayBuffer());
	const metadata = await sharp(buffer, { limitInputPixels: 20_000_000 })
		.metadata()
		.catch(() => null);
	if (
		!metadata ||
		!["jpeg", "png", "webp"].includes(metadata.format) ||
		(metadata.pages ?? 1) > 1
	) {
		return {
			error: "Choose a still JPG, PNG or WebP image up to 20 megapixels.",
		} as const;
	}
	const qrContent = await decodeQrFromBuffer(buffer);
	// Maximum byte capacity of the level M QR rendered on the public page.
	if (!qrContent || Buffer.byteLength(qrContent) > 2331) {
		return {
			error:
				"Could not read a usable QR code. Try a clearer image or crop the poster around the code.",
		} as const;
	}
	return { buffer, qrContent };
}

export async function previewQrReplacement(data: FormData) {
	await requireAdminSession();
	const result = await readReplacement(data);
	if (result.error) return { error: result.error };
	return { qrContent: result.qrContent };
}

export async function saveQrReplacement(
	institutionId: number,
	data: FormData,
	previewContent: string,
	expectedVersion: string,
) {
	await requireAdminSession();
	const result = await readReplacement(data);
	if (result.error) return { error: result.error };
	if (!expectedVersion || result.qrContent !== previewContent) {
		return {
			error: "The QR changed. Select the image again and verify the recipient.",
		};
	}
	const duplicate = await getQrContentDuplicate(
		institutionId,
		result.qrContent,
	);
	if (duplicate) {
		return {
			error: `This QR already belongs to #${duplicate.id} ${duplicate.name}.`,
		};
	}
	const qrImage = await r2Storage.uploadFile(result.buffer);
	try {
		await updateInstitutionByAdmin(
			institutionId,
			{ qrImage, qrContent: result.qrContent },
			expectedVersion,
		);
	} catch (error) {
		// Only remove an upload when the transaction definitely rejected the edit.
		if (error instanceof Error && error.message === STALE_SUBMISSION_MESSAGE) {
			await r2Storage
				.deleteFile(qrImage)
				.catch(() => console.warn("Could not remove unused QR upload"));
			return { error: STALE_SUBMISSION_MESSAGE };
		}
		throw error;
	}
	updateTag("institutions");
	revalidatePath(`/admin/institutions/pending/${institutionId}`);
	revalidatePath(`/admin/institutions/approved/${institutionId}`);
	return { qrContent: result.qrContent };
}
