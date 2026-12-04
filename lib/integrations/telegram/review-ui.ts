import {
	getReviewBlockerCodes,
	type ReviewBlockerCode,
} from "@/lib/features/institution-review/review-blockers";
import {
	compareRecipient,
	type DuplicateCandidate,
	inspectDuitNow,
	type ReviewMetadata,
	reviewVersion,
} from "@/lib/features/institution-review/telegram-evidence";
import { assessmentCardSummary } from "./review-assessment-copy";

export type TelegramReviewScope = "community" | "imports" | "all" | "held";

export type RejectionTemplateKey = "unclear" | "individual" | "duplicate";

export type ReviewCallback = {
	action:
		| "approve"
		| "approve-confirm"
		| "reject"
		| "reject-template"
		| "reject-template-confirm"
		| "reject-custom"
		| "reject-custom-confirm"
		| "reject-custom-edit"
		| "cancel"
		| "next"
		| "find-address"
		| "undo"
		| "tools"
		| "payload"
		| "location"
		| "qr"
		| "compare"
		| "hold"
		| "resume-held"
		| "analysis"
		| "analysis-details"
		| "evidence";
	scope: TelegramReviewScope;
	institutionId: number;
	template?: RejectionTemplateKey;
	reviewMessageId?: number;
};

export type TelegramInlineButton = {
	text: string;
	callback_data?: string;
	url?: string;
};

export type TelegramInlineKeyboard = {
	inline_keyboard: TelegramInlineButton[][];
};

export type TelegramReviewCandidate = {
	id: number;
	version?: string;
	reviewMetadata?: ReviewMetadata | null;
	duplicates?: DuplicateCandidate[];
	name: string;
	category: string;
	state: string;
	city: string;
	address: string | null;
	qrImage: string | null;
	qrContent: string | null;
	supportedPayment: string[] | null;
	coords: [number, number] | null;
	contributorName: string | null;
	partnerName: string | null;
	sourceUrl: string | null;
	createdAt: Date;
	duplicateInstitutionId: number | null;
	position: number;
	total: number;
	quest?: { mosqueName: string; attempts: number };
};

const CALLBACK_ACTION_CODES = {
	approve: "a",
	"approve-confirm": "A",
	reject: "r",
	"reject-template": "t",
	"reject-template-confirm": "T",
	"reject-custom": "c",
	"reject-custom-confirm": "C",
	"reject-custom-edit": "e",
	cancel: "x",
	next: "n",
	"find-address": "f",
	undo: "u",
	tools: "m",
	payload: "p",
	location: "l",
	qr: "q",
	compare: "d",
	hold: "h",
	"resume-held": "s",
	analysis: "g",
	"analysis-details": "G",
	evidence: "v",
} as const satisfies Record<ReviewCallback["action"], string>;

const ACTIONS_BY_CODE = Object.fromEntries(
	Object.entries(CALLBACK_ACTION_CODES).map(([action, code]) => [code, action]),
) as Record<string, ReviewCallback["action"]>;

const SCOPE_CODES = {
	community: "h",
	imports: "i",
	all: "a",
	held: "d",
} as const satisfies Record<TelegramReviewScope, string>;

const SCOPES_BY_CODE = Object.fromEntries(
	Object.entries(SCOPE_CODES).map(([scope, code]) => [code, scope]),
) as Record<string, TelegramReviewScope>;

const TEMPLATE_KEYS = new Set<RejectionTemplateKey>([
	"unclear",
	"individual",
	"duplicate",
]);

export const TELEGRAM_MENU_BUTTONS = {
	reviewNext: "▶️ Review next",
	queue: "📊 Queue",
	resume: "↩️ Resume review",
	all: "📥 All pending",
	community: "👤 Community submissions",
	imports: "🤖 Bulk imports",
	openAdmin: "🌐 Open web admin",
	held: "⏸ Held submissions",
} as const;

export const TELEGRAM_REVIEW_MENU = {
	keyboard: [
		[TELEGRAM_MENU_BUTTONS.reviewNext, TELEGRAM_MENU_BUTTONS.queue],
		[TELEGRAM_MENU_BUTTONS.resume, TELEGRAM_MENU_BUTTONS.all],
		[TELEGRAM_MENU_BUTTONS.community, TELEGRAM_MENU_BUTTONS.imports],
		[TELEGRAM_MENU_BUTTONS.held, TELEGRAM_MENU_BUTTONS.openAdmin],
	],
	resize_keyboard: true,
	is_persistent: true,
	input_field_placeholder: "Choose a review action",
} as const;

export const REJECTION_TEMPLATE_KEYS = [
	"unclear",
	"individual",
	"duplicate",
] as const satisfies readonly RejectionTemplateKey[];

export const REJECTION_TEMPLATE_LABELS: Record<RejectionTemplateKey, string> = {
	unclear: "📷 Tidak jelas",
	individual: "👤 Individu",
	duplicate: "♻️ Duplicate",
};

export function encodeReviewCallback(callback: ReviewCallback): string {
	const parts = [
		"rv",
		CALLBACK_ACTION_CODES[callback.action],
		SCOPE_CODES[callback.scope],
		String(callback.institutionId),
	];
	if (callback.template) parts.push(callback.template);
	if (callback.reviewMessageId) {
		if (!callback.template) parts.push("-");
		parts.push(String(callback.reviewMessageId));
	}
	return parts.join(":");
}

export function decodeReviewCallback(value: string): ReviewCallback | null {
	const [
		prefix,
		actionCode,
		scopeCode,
		rawId,
		rawTemplate,
		rawReviewMessageId,
		...rest
	] = value.split(":");
	if (prefix !== "rv" || rest.length > 0) return null;

	const action = ACTIONS_BY_CODE[actionCode ?? ""];
	const scope = SCOPES_BY_CODE[scopeCode ?? ""];
	const institutionId = Number(rawId);
	if (
		!action ||
		!scope ||
		!Number.isInteger(institutionId) ||
		institutionId < 1
	) {
		return null;
	}

	const template =
		rawTemplate && rawTemplate !== "-"
			? (rawTemplate as RejectionTemplateKey)
			: undefined;
	const reviewMessageId = rawReviewMessageId
		? Number(rawReviewMessageId)
		: undefined;
	if (template && !TEMPLATE_KEYS.has(template)) return null;
	if (
		reviewMessageId !== undefined &&
		(!Number.isInteger(reviewMessageId) || reviewMessageId < 1)
	) {
		return null;
	}
	if (
		reviewMessageId &&
		action !== "reject-custom-confirm" &&
		action !== "reject-custom-edit" &&
		action !== "cancel"
	) {
		return null;
	}
	if (
		(action === "reject-template" || action === "reject-template-confirm") &&
		!template
	) {
		return null;
	}
	if (
		template &&
		action !== "reject-template" &&
		action !== "reject-template-confirm"
	) {
		return null;
	}

	return {
		action,
		scope,
		institutionId,
		...(template ? { template } : {}),
		...(reviewMessageId ? { reviewMessageId } : {}),
	};
}

export function escapeTelegramHtml(value: string): string {
	return value
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;");
}

export function buildReviewedCardStatus(input: {
	institutionId: number;
	decision: "approved" | "rejected";
	reviewerName: string | null;
}): string {
	const approved = input.decision === "approved";
	return [
		`${approved ? "✅" : "❌"} <b>${approved ? "APPROVED" : "REJECTED"} · #${input.institutionId}</b>`,
		`Reviewed by ${escapeTelegramHtml(input.reviewerName || "configured admin")}`,
	].join("\n");
}

const BLOCKER_MESSAGES: Record<
	Exclude<ReviewBlockerCode, "duplicate">,
	string
> = {
	"qr-image": "QR image is missing",
	"qr-content": "QR content is missing",
	address: "address is missing",
	coords: "coordinates are missing",
};

export function getReviewBlockers(
	candidate: Pick<
		TelegramReviewCandidate,
		"qrImage" | "qrContent" | "address" | "coords" | "duplicateInstitutionId"
	>,
): string[] {
	return getReviewBlockerCodes(candidate).map((blocker) =>
		blocker.code === "duplicate"
			? `QR content duplicates institution #${blocker.duplicateInstitutionId}`
			: BLOCKER_MESSAGES[blocker.code],
	);
}

function buildAdminUrl(baseUrl: string | null, institutionId: number) {
	if (!baseUrl) return null;
	try {
		return new URL(
			`/admin/institutions/pending/${institutionId}`,
			baseUrl,
		).toString();
	} catch {
		return null;
	}
}

function callbackButton(
	text: string,
	action: ReviewCallback["action"],
	scope: TelegramReviewScope,
	institutionId: number,
): TelegramInlineButton {
	return {
		text,
		callback_data: encodeReviewCallback({ action, scope, institutionId }),
	};
}

export function buildReviewCard(
	candidate: TelegramReviewCandidate,
	scope: TelegramReviewScope,
	options: { adminBaseUrl: string | null; note?: string | null },
): {
	caption: string;
	qrFollowUpText: string | null;
	replyMarkup: TelegramInlineKeyboard;
} {
	const isImport =
		Boolean(candidate.sourceUrl) && !candidate.sourceUrl?.startsWith("http");
	const label = isImport ? "BULK IMPORT" : "COMMUNITY SUBMISSION";

	const qr = inspectDuitNow(candidate.qrContent);
	const analysis = candidate.reviewMetadata?.analysis;
	const currentAnalysis =
		analysis?.version === reviewVersion(candidate) ? analysis : undefined;
	const providerStatus = currentAnalysis?.error?.match(/^http_(\d{3})$/)?.[1];
	const ai = (
		currentAnalysis?.state === "complete" && currentAnalysis.result
			? assessmentCardSummary(currentAnalysis.result, candidate.qrContent)
			: currentAnalysis?.state === "queued" ||
				  currentAnalysis?.state === "processing"
				? "AI: Checking image…"
				: currentAnalysis?.state === "unavailable"
					? `AI: ${providerStatus ? `Provider unavailable (${providerStatus})` : "Photo check unavailable"}. Review manually or retry later.`
					: "AI: Not checked. Open Review tools to request a photo check."
	).slice(0, 120);
	const headings = [`${label} · #${candidate.id}`, candidate.name.slice(0, 90)];
	const lines = [
		`${candidate.city.slice(0, 50)}, ${candidate.state}`,
		`Address: ${(candidate.address || "Missing").slice(0, 130)}`,
		"",
		`Recipient: ${(qr.recipient || "Not decoded").slice(0, 90)}`,
		...(!qr.recipient
			? ["⚠️ Recipient not decoded. Check the QR."]
			: compareRecipient(candidate.name, qr.recipient).startsWith(
						"name matches",
				  )
				? []
				: ["⚠️ Name differs or is incomplete. Verify ownership."]),
		...(!candidate.qrContent
			? ["⚠️ QR payload missing. Use Retry/replace QR."]
			: []),
		...(!candidate.coords
			? ["⚠️ Map coordinates missing. Set location before approval."]
			: []),
		...(candidate.duplicates?.length || candidate.duplicateInstitutionId
			? ["⚠️ Possible duplicate. Compare before approval."]
			: []),
		...(candidate.reviewMetadata?.held ? ["⏸ Held"] : []),
		...(candidate.partnerName
			? [`Partner: ${candidate.partnerName.slice(0, 40)}`]
			: []),
		...(candidate.quest
			? [
					`Quest: ${candidate.quest.mosqueName.slice(0, 60)}, ${candidate.quest.attempts} ${candidate.quest.attempts === 1 ? "attempt" : "attempts"}`,
				]
			: []),
		"",
		ai,
		"",
		`Queue: ${candidate.position} of ${candidate.total}`,
	];
	const baseText = [...headings, ...lines].join("\n");
	const baseHtml = [
		...headings.map((line) => `<b>${escapeTelegramHtml(line)}</b>`),
		escapeTelegramHtml(lines.join("\n")),
	].join("\n");
	const payload = candidate.qrContent;
	// Reserve the longest AI status so completion never moves an inline payload
	// below the card without sending its fallback reply.
	const fitsPayload =
		!!payload &&
		baseText.length +
			(120 - ai.length) +
			"\n\nQR payload\n".length +
			payload.length <=
			1024;
	const caption = !payload
		? baseHtml
		: fitsPayload
			? `${baseHtml}\n\n<b>QR payload</b>\n<code>${escapeTelegramHtml(payload)}</code>`
			: `${baseHtml}\n\nQR payload is in the message below.`;
	const qrFollowUpText =
		payload && !fitsPayload
			? `<b>QR payload · #${candidate.id}</b>\n<code>${escapeTelegramHtml(payload)}</code>`
			: null;
	const rows: TelegramInlineButton[][] = [
		[
			callbackButton("✅ Approve", "approve", scope, candidate.id),
			callbackButton("❌ Reject", "reject", scope, candidate.id),
		],
		[
			callbackButton("⏭ Skip", "next", scope, candidate.id),
			callbackButton(
				candidate.reviewMetadata?.held ? "↩️ Resume submission" : "⏸ Hold",
				candidate.reviewMetadata?.held ? "resume-held" : "hold",
				scope,
				candidate.id,
			),
		],
		[callbackButton("🔧 Review tools", "tools", scope, candidate.id)],
	];
	const adminUrl = buildAdminUrl(options.adminBaseUrl, candidate.id);
	if (adminUrl) rows[2].push({ text: "✏️ Web admin", url: adminUrl });

	return {
		caption,
		qrFollowUpText,
		replyMarkup: { inline_keyboard: rows },
	};
}

export function buildReviewTools(
	candidate: TelegramReviewCandidate,
	scope: TelegramReviewScope,
): TelegramInlineKeyboard {
	const rows = [
		[
			callbackButton(
				"QR details / full payload",
				"payload",
				scope,
				candidate.id,
			),
			callbackButton("Confirm evidence", "evidence", scope, candidate.id),
		],
		[
			callbackButton("Edit location", "location", scope, candidate.id),
			callbackButton("Retry/replace QR", "qr", scope, candidate.id),
		],
		[
			callbackButton("Compare duplicates", "compare", scope, candidate.id),
			callbackButton("Retry analysis", "analysis", scope, candidate.id),
		],
	];
	const analysis = candidate.reviewMetadata?.analysis;
	if (
		analysis?.state === "complete" &&
		analysis.version === reviewVersion(candidate)
	)
		rows.push([
			callbackButton("Photo details", "analysis-details", scope, candidate.id),
		]);
	if (!candidate.address?.trim() || !candidate.coords)
		rows.push([
			callbackButton("📍 Find address", "find-address", scope, candidate.id),
		]);
	return { inline_keyboard: rows };
}

function templateButton(
	key: RejectionTemplateKey,
	institutionId: number,
	scope: TelegramReviewScope,
): TelegramInlineButton {
	return {
		text: REJECTION_TEMPLATE_LABELS[key],
		callback_data: encodeReviewCallback({
			action: "reject-template",
			scope,
			institutionId,
			template: key,
		}),
	};
}

export function buildRejectionMenu(
	institutionId: number,
	scope: TelegramReviewScope,
): TelegramInlineKeyboard {
	return {
		inline_keyboard: [
			[
				templateButton("unclear", institutionId, scope),
				templateButton("individual", institutionId, scope),
			],
			[templateButton("duplicate", institutionId, scope)],
			[
				callbackButton(
					"✍️ Custom reason",
					"reject-custom",
					scope,
					institutionId,
				),
			],
			[callbackButton("↩️ Cancel", "cancel", scope, institutionId)],
		],
	};
}

export function buildUndoKeyboard(
	institutionId: number,
	scope: TelegramReviewScope,
): TelegramInlineKeyboard {
	return {
		inline_keyboard: [
			[callbackButton("↩️ Undo", "undo", scope, institutionId)],
		],
	};
}

export function buildApprovalConfirmation(
	institutionId: number,
	scope: TelegramReviewScope,
): TelegramInlineKeyboard {
	return {
		inline_keyboard: [
			[
				callbackButton(
					"✅ Confirm approval",
					"approve-confirm",
					scope,
					institutionId,
				),
				callbackButton("↩️ Cancel", "cancel", scope, institutionId),
			],
		],
	};
}

export function buildTemplateRejectionConfirmation(
	institutionId: number,
	scope: TelegramReviewScope,
	template: RejectionTemplateKey,
): TelegramInlineKeyboard {
	return {
		inline_keyboard: [
			[
				{
					text: "❌ Confirm rejection",
					callback_data: encodeReviewCallback({
						action: "reject-template-confirm",
						scope,
						institutionId,
						template,
					}),
				},
				callbackButton("↩️ Cancel", "cancel", scope, institutionId),
			],
		],
	};
}

export function buildCustomReasonPrompt(
	institutionId: number,
	scope: TelegramReviewScope,
	reviewMessageId: number,
): string {
	return `Reply with a custom rejection reason for #${institutionId} [${scope}:${reviewMessageId}].`;
}

export function parseCustomReasonPrompt(text: string): {
	institutionId: number;
	scope: TelegramReviewScope;
	reviewMessageId: number;
} | null {
	const match = text.match(
		/^Reply with a custom rejection reason for #(\d+) \[(community|imports|all):(\d+)\]\.$/,
	);
	if (!match) return null;
	const institutionId = Number(match[1]);
	const scope = match[2] as TelegramReviewScope;
	const reviewMessageId = Number(match[3]);
	return Number.isInteger(institutionId) &&
		institutionId > 0 &&
		Number.isInteger(reviewMessageId) &&
		reviewMessageId > 0
		? { institutionId, scope, reviewMessageId }
		: null;
}

const CUSTOM_REASON_PREFIX = "Custom rejection reason for";

export function buildCustomReasonConfirmation(
	institutionId: number,
	scope: TelegramReviewScope,
	reason: string,
	reviewMessageId?: number,
): {
	text: string;
	plainText: string;
	replyMarkup: TelegramInlineKeyboard;
} {
	const normalizedReason = reason.trim();
	const heading = `${CUSTOM_REASON_PREFIX} #${institutionId}:`;
	return {
		text: `<b>${heading}</b>\n\n${escapeTelegramHtml(normalizedReason)}`,
		plainText: `${heading}\n\n${normalizedReason}`,
		replyMarkup: {
			inline_keyboard: [
				[
					{
						text: "❌ Confirm rejection",
						callback_data: encodeReviewCallback({
							action: "reject-custom-confirm",
							scope,
							institutionId,
							...(reviewMessageId ? { reviewMessageId } : {}),
						}),
					},
					{
						text: "✏️ Edit reason",
						callback_data: encodeReviewCallback({
							action: "reject-custom-edit",
							scope,
							institutionId,
							...(reviewMessageId ? { reviewMessageId } : {}),
						}),
					},
				],
				[
					{
						text: "↩️ Cancel",
						callback_data: encodeReviewCallback({
							action: "cancel",
							scope,
							institutionId,
							...(reviewMessageId ? { reviewMessageId } : {}),
						}),
					},
				],
			],
		},
	};
}

export function extractCustomReason(
	messageText: string,
	institutionId: number,
): string | null {
	const prefix = `${CUSTOM_REASON_PREFIX} #${institutionId}:\n\n`;
	if (!messageText.startsWith(prefix)) return null;
	const reason = messageText.slice(prefix.length).trim();
	return reason || null;
}
