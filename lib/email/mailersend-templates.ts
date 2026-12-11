import { z } from "zod";
import { env } from "@/env";

const summary = z.object({
	id: z.string().min(1),
	name: z.string(),
	origin: z.string().nullish(),
});
const detail = summary.extend({
	html: z.string().nullish(),
	text: z.string().nullish(),
	domain: z.object({ id: z.string() }).nullish(),
});

export class TemplateProviderError extends Error {
	constructor(
		readonly status: number | null,
		message: string,
	) {
		super(message);
	}
	get confirmedRejection() {
		return (
			this.status !== null &&
			this.status >= 400 &&
			this.status < 500 &&
			this.status !== 408
		);
	}
}

async function request<T>(
	path: string,
	schema: z.ZodType<T>,
	method = "GET",
	body?: object,
): Promise<T> {
	if (!env.MAILERSEND_API_KEY)
		throw new TemplateProviderError(
			401,
			"Kunci API MailerSend belum dikonfigurasi.",
		);
	let response: Response;
	let data: unknown;
	try {
		response = await fetch(`https://api.mailersend.com/v1/templates${path}`, {
			method,
			headers: {
				Authorization: `Bearer ${env.MAILERSEND_API_KEY}`,
				Accept: "application/json",
				"Content-Type": "application/json",
			},
			body: body ? JSON.stringify(body) : undefined,
			cache: "no-store",
			redirect: "error",
			signal: AbortSignal.timeout(8_000),
		});
		data = await response.json().catch(() => null);
	} catch {
		throw new TemplateProviderError(
			null,
			"Tiada respons yang dapat disahkan daripada MailerSend.",
		);
	}
	if (!response.ok) {
		const raw = JSON.stringify(data);
		const code = raw.match(/\bMS\d{5}\b/)?.[0];
		const explanation =
			/quota|limit|max(?:imum)? number|upgrade/i.test(raw) ||
			response.status === 429
				? "Had MailerSend telah dicapai. Semak kuota templat dan had permintaan dalam MailerSend."
				: `MailerSend menolak permintaan (HTTP ${response.status}).`;
		throw new TemplateProviderError(
			response.status,
			code ? `${explanation} (${code})` : explanation,
		);
	}
	const result = schema.safeParse(data);
	if (!result.success)
		throw new TemplateProviderError(
			null,
			"Respons templat MailerSend tidak dapat disahkan.",
		);
	return result.data;
}

export async function listProviderTemplates() {
	const schema = z.object({
		data: z.array(summary),
		links: z.object({ next: z.string().nullish() }),
	});
	const templates: z.infer<typeof summary>[] = [];
	for (let page = 1; ; page++) {
		const result = await request(`?limit=100&page=${page}`, schema);
		templates.push(...result.data);
		if (!result.links.next) return templates;
	}
}

export async function getProviderTemplate(id: string) {
	return (
		await request(`/${encodeURIComponent(id)}`, z.object({ data: detail }))
	).data;
}

type ProviderContent = {
	name: string;
	html: string;
	text: string;
	domain_id?: string;
};
const writeResponse = z.object({ data: z.object({ id: z.string().min(1) }) });

export async function createProviderTemplate(content: ProviderContent) {
	return (await request("", writeResponse, "POST", content)).data.id;
}

export async function updateProviderTemplate(
	id: string,
	content: ProviderContent,
) {
	const result = await request(
		`/${encodeURIComponent(id)}`,
		writeResponse,
		"PUT",
		content,
	);
	if (result.data.id !== id)
		throw new TemplateProviderError(
			null,
			"ID templat MailerSend tidak sepadan.",
		);
}
