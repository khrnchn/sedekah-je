export const institutionReportReasons = [
	"qr_tidak_sah",
	"qr_blur",
	"maklumat_salah",
	"duplikat",
	"lain_lain",
] as const;

export const bankAccountReportReasons = [
	"akaun_bank_salah",
	"lain_lain",
] as const;

/** Shared by the public report form, the API validation, and the admin queue. */
export const qrReportReasons = [
	...institutionReportReasons,
	"akaun_bank_salah",
] as const;

export type QrReportReason = (typeof qrReportReasons)[number];

export const qrReportReasonLabels: Record<QrReportReason, string> = {
	qr_tidak_sah: "Kod QR tidak sah atau gagal diimbas",
	qr_blur: "Imej kod QR tidak jelas",
	maklumat_salah: "Maklumat institusi tidak tepat",
	duplikat: "Institusi ini sudah ada dalam direktori",
	lain_lain: "Masalah lain",
	akaun_bank_salah: "Maklumat akaun bank tidak tepat atau sudah lapuk",
};

export const qrReportStatuses = ["open", "resolved", "dismissed"] as const;

export type QrReportStatus = (typeof qrReportStatuses)[number];
