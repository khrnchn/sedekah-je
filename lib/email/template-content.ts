export const mailerSendTemplateBodyLimit = 2_000_000;

export const emailEvents = [
	"institution_received",
	"institution_approved",
	"institution_rejected",
	"bank_account_approved",
] as const;

export type EmailEvent = (typeof emailEvents)[number];

const institutionSample = {
	name: "Nur Aisyah",
	institutionName: "Masjid Al-Hidayah",
};

export const emailEventDetails = {
	institution_received: {
		label: "Permohonan institusi diterima",
		subject: "Submission anda telah diterima – SedekahJe",
		sample: institutionSample,
	},
	institution_approved: {
		label: "Institusi diluluskan",
		subject: "Submission anda telah diluluskan – SedekahJe",
		sample: {
			...institutionSample,
			city: "Shah Alam",
			state: "Selangor",
			category: "masjid",
			approveLink: "https://sedekah.je/masjid/contoh",
		},
	},
	institution_rejected: {
		label: "Institusi ditolak",
		subject: "Submission anda tidak diluluskan – SedekahJe",
		sample: {
			...institutionSample,
			adminNotes: "Sila muat naik kod QR yang lebih jelas.",
			editLink: "https://sedekah.je/my-contributions",
		},
	},
	bank_account_approved: {
		label: "Akaun bank diluluskan",
		subject: "Akaun bank yang anda hantar telah diluluskan – SedekahJe",
		sample: {
			...institutionSample,
			institutionLink: "https://sedekah.je/masjid/contoh",
		},
	},
} satisfies Record<
	EmailEvent,
	{ label: string; subject: string; sample: Record<string, string> }
>;

type Content = { subject: string; html: string; plainText: string };
const placeholderPattern = /{{\s*([A-Za-z][A-Za-z0-9_]*)\s*}}/g;

export function validateTemplateContent(
	content: Content,
	event: EmailEvent | null,
) {
	if (
		!content.subject.trim() ||
		!content.html.trim() ||
		!content.plainText.trim()
	) {
		return "Isi subjek, HTML dan teks biasa sebelum menerbitkan.";
	}
	const body = [content.html, content.plainText].join("\n");
	const source = [content.subject, body].join("\n");
	const placeholders = new Set(
		[...source.matchAll(placeholderPattern)].map((match) => match[1]),
	);
	if (/{[{%#]/.test(source.replaceAll(placeholderPattern, ""))) {
		return "Gunakan pemboleh ubah ringkas seperti {{ institutionName }}.";
	}
	if (!event) return null;
	const allowed = emailEventDetails[event].sample;
	const invalid = [...placeholders].filter(
		(key) => !Object.hasOwn(allowed, key),
	);
	if (invalid.length)
		return `Pemboleh ubah yang tidak tersedia: ${invalid.join(", ")}.`;
	if (event === "bank_account_approved") {
		const bodyPlaceholders = new Set(
			[...body.matchAll(placeholderPattern)].map((match) => match[1]),
		);
		const missing = ["institutionName", "institutionLink"].filter(
			(key) => !bodyPlaceholders.has(key),
		);
		if (missing.length)
			return `Pemboleh ubah diperlukan: ${missing.join(", ")}.`;
	}
	return null;
}

function escapeHtml(value: string) {
	return value
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;")
		.replaceAll("'", "&#39;");
}

export function previewTemplate(content: Content, event: EmailEvent | null) {
	const sample: Record<string, string> = event
		? emailEventDetails[event].sample
		: {
				...emailEventDetails.institution_approved.sample,
				...emailEventDetails.institution_rejected.sample,
				...emailEventDetails.bank_account_approved.sample,
			};
	const render = (value: string, html = false) =>
		value.replaceAll(placeholderPattern, (match, key: string) => {
			if (!Object.hasOwn(sample, key)) return match;
			return html ? escapeHtml(sample[key]) : sample[key];
		});
	return {
		subject: render(content.subject),
		plainText: render(content.plainText),
		html: `<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'">${render(content.html, true)}`,
	};
}
