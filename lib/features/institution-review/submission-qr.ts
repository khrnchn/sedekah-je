import { decodeQrFromBuffer } from "@/lib/qr-decode";

const MAX_QR_IMAGE_BYTES = 5 * 1024 * 1024;

export async function prepareSubmissionQr(
	file: File,
	fallback: FormDataEntryValue | null,
) {
	if (file.size > MAX_QR_IMAGE_BYTES) {
		return {
			kind: "invalid",
			message: "Saiz fail imej terlalu besar. Had maksimum adalah 5MB.",
		} as const;
	}
	if (!file.type.startsWith("image/")) {
		return {
			kind: "invalid",
			message: "Fail yang dimuat naik mestilah imej.",
		} as const;
	}

	const buffer = Buffer.from(await file.arrayBuffer());
	const decoded = await decodeQrFromBuffer(buffer);
	const content =
		decoded ?? (typeof fallback === "string" ? fallback.trim() || null : null);
	return { kind: "prepared", buffer, content } as const;
}
