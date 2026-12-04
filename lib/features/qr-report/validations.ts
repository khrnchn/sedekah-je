import { z } from "zod";
import { qrReportReasons } from "@/lib/features/qr-report/reasons";

export const qrReportNoteMaxLength = 500;

export const qrReportSchema = z.object({
	institutionId: z.number().int().positive(),
	reason: z.enum(qrReportReasons),
	bankAccountId: z.number().int().positive().optional(),
	note: z.string().trim().max(qrReportNoteMaxLength).optional(),
	// Honeypot: hidden from people, so only bots fill it in.
	website: z.string().optional(),
});

export type QrReportInput = z.infer<typeof qrReportSchema>;
