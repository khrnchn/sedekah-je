import { z } from "zod";
import { bankIds, getBank } from "@/lib/banks";

export const BANK_EVIDENCE_MAX_BYTES = 5 * 1024 * 1024;

export function normalizeAccountNumber(raw: string): string {
	return raw.replace(/[\s-]/g, "");
}

const accountNumberSchema = z
	.string()
	.transform(normalizeAccountNumber)
	.pipe(
		z.string().regex(/^\d{5,20}$/, "Nombor akaun mestilah 5 hingga 20 digit."),
	);

const optionalText = (maxLength: number) =>
	z.preprocess(
		(value) =>
			value == null || (typeof value === "string" && value.trim() === "")
				? undefined
				: value,
		z.string().trim().max(maxLength).optional(),
	);

const evidenceUrlSchema = z.preprocess(
	(value) =>
		value == null || (typeof value === "string" && value.trim() === "")
			? undefined
			: value,
	z.string().trim().url("URL tidak sah").optional(),
);

const evidenceImageSchema = z.preprocess(
	(value) => (value instanceof File && value.size === 0 ? undefined : value),
	z
		.instanceof(File)
		.refine(
			(file) => file.type.startsWith("image/"),
			"Fail yang dimuat naik mestilah imej.",
		)
		.refine(
			(file) => file.size <= BANK_EVIDENCE_MAX_BYTES,
			"Saiz fail imej terlalu besar. Had maksimum adalah 5MB.",
		)
		.optional(),
);

export const bankAccountSubmissionSchema = z
	.object({
		institutionId: z.coerce.number().int().positive(),
		bankId: z
			.enum(bankIds)
			.refine(
				(id) => getBank(id)?.active === true,
				"Sila pilih bank yang sah.",
			),
		accountNumber: accountNumberSchema,
		accountHolder: z.string().trim().min(3).max(255),
		purpose: optionalText(100),
		evidenceUrl: evidenceUrlSchema,
		evidenceImage: evidenceImageSchema,
		// Honeypot: hidden from people, so only bots fill it in.
		website: z.string().optional(),
	})
	.superRefine((value, ctx) => {
		if (!value.evidenceUrl && !value.evidenceImage) {
			ctx.addIssue({
				code: "custom",
				path: ["evidenceUrl"],
				message: "Sila sertakan pautan rasmi atau gambar papan derma.",
			});
		}
	});

export type BankAccountSubmissionInput = z.infer<
	typeof bankAccountSubmissionSchema
>;

export const bankAccountReviewSchema = z.object({
	id: z.coerce.number().int().positive(),
	bankId: z.enum(bankIds),
	accountNumber: accountNumberSchema,
	accountHolder: z.string().trim().min(3).max(255),
	purpose: optionalText(100),
	adminNotes: z.string().trim().max(1000).optional(),
});

export type BankAccountReviewInput = z.infer<typeof bankAccountReviewSchema>;
