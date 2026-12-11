import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import {
	emailTemplateAssignments,
	emailTemplateDrafts,
} from "@/db/email_templates";
import { env } from "@/env";
import { sendEventTemplate } from "@/lib/email/institution-template";
import {
	defaultTemplateAssignment,
	resolveTemplateAssignment,
} from "@/lib/email/template-assignments";
import { emailEvents } from "@/lib/email/template-content";
import {
	publishTemplate,
	saveTemplateDraft,
} from "@/lib/email/template-management";

const enabled = process.env.EMAIL_TEMPLATE_LOCAL_TESTS === "true";
if (
	enabled &&
	(!["localhost", "127.0.0.1"].includes(new URL(env.DATABASE_URL).hostname) ||
		env.MAILERSEND_API_KEY !== "template-test")
) {
	throw new Error(
		"Template tests require a loopback database and the stub key.",
	);
}
const local = enabled ? test : test.skip;
const actor = "template-test-actor";
const draftIds: string[] = [];
const provider = new Map([
	[
		"api-original",
		{
			id: "api-original",
			name: "Original API template",
			html: "<p>{{institutionName}}</p>",
			text: "{{institutionName}}",
			origin: "api",
		},
	],
	[
		"dashboard-original",
		{
			id: "dashboard-original",
			name: "Dashboard template",
			html: "<p>{{institutionName}}</p>",
			text: "{{institutionName}}",
			origin: undefined,
		},
	],
]);
const sends: Record<string, unknown>[] = [];
let posts = 0;
let postMode: "normal" | "quota" | "timeout" = "normal";
const realFetch = globalThis.fetch;

before(() => {
	if (!enabled) return;
	globalThis.fetch = async (input, init) => {
		const url = new URL(input instanceof Request ? input.url : input);
		assert.equal(url.host, "api.mailersend.com");
		const method = init?.method ?? "GET";
		const id = url.pathname.split("/").at(-1) ?? "";
		const body = typeof init?.body === "string" ? JSON.parse(init.body) : {};
		if (id === "email") {
			sends.push(body);
			return new Response(null, {
				status: 202,
				headers: { "x-message-id": "stub-message-id" },
			});
		}
		if (method === "POST") {
			posts++;
			if (postMode === "quota")
				return Response.json(
					{ message: "Template quota exceeded" },
					{ status: 422 },
				);
			const assigned = `stub-${posts}`;
			provider.set(assigned, { ...body, id: assigned, origin: "api" });
			if (postMode === "timeout")
				throw new DOMException("Timed out after write", "TimeoutError");
			return Response.json({ data: { id: assigned } }, { status: 201 });
		}
		if (method === "PUT") {
			if (provider.get(id)?.origin !== "api")
				return new Response(null, { status: 404 });
			provider.set(id, { ...body, id, origin: "api" });
			return Response.json({ data: { id } });
		}
		if (id === "templates")
			return Response.json({
				data: [...provider.values()],
				links: { next: null },
			});
		if (!provider.has(id)) return new Response(null, { status: 404 });
		return Response.json({ data: provider.get(id) });
	};
});

after(async () => {
	if (!enabled) return;
	globalThis.fetch = realFetch;
	await db
		.delete(emailTemplateAssignments)
		.where(eq(emailTemplateAssignments.publishedBy, actor));
	for (const id of draftIds)
		await db.delete(emailTemplateDrafts).where(eq(emailTemplateDrafts.id, id));
});

const content = {
	event: "institution_received" as const,
	name: "Test published template",
	subject: "New subject {{name}}",
	html: "<p>{{institutionName}}</p>",
	plainText: "{{institutionName}}",
};

void local(
	"draft saves preserve defaults and the first send after publish uses the new assignment",
	async () => {
		for (const event of emailEvents)
			assert.deepEqual(
				await resolveTemplateAssignment(event),
				defaultTemplateAssignment(event),
			);
		const draft = await saveTemplateDraft(
			{ templateId: "api-original", revision: 0 },
			content,
		);
		draftIds.push(draft.id);
		const send = () =>
			sendEventTemplate({
				event: "institution_received",
				recipientEmail: "test@example.test",
				recipientName: "Example",
				personalization: { institutionName: "Test mosque" },
			});
		await send();
		assert.equal(
			sends.at(-1)?.template_id,
			env.MAILERSEND_SUBMISSION_RECEIPT_TEMPLATE_ID,
		);
		assert.equal(provider.get("api-original")?.name, "Original API template");
		const writes = await Promise.allSettled([
			publishTemplate(draft, "publish", actor),
			publishTemplate(draft, "publish", actor),
		]);
		assert.equal(
			writes.filter((result) => result.status === "fulfilled").length,
			1,
		);
		assert.equal(provider.get("api-original")?.name, content.name);
		assert.equal((await send()).ok, true);
		assert.equal(sends.at(-1)?.template_id, "api-original");
		assert.equal(sends.at(-1)?.subject, content.subject);
		await assert.rejects(
			saveTemplateDraft({ id: draft.id, revision: draft.revision }, content),
			/Draf telah berubah/,
		);
	},
);

void local(
	"dashboard copy preserves a quota-rejected draft and reconciles an uncertain creation only once",
	async () => {
		const draft = await saveTemplateDraft(
			{ templateId: "dashboard-original", revision: 0 },
			{ ...content, event: "institution_rejected" },
		);
		draftIds.push(draft.id);
		const detected = await publishTemplate(draft, "publish", actor);
		assert.equal(detected.draft.origin, "dashboard");
		assert.deepEqual(
			await resolveTemplateAssignment("institution_rejected"),
			defaultTemplateAssignment("institution_rejected"),
		);
		postMode = "quota";
		await assert.rejects(
			publishTemplate(detected.draft, "copy", actor),
			/Had MailerSend/,
		);
		const [saved] = await db
			.select()
			.from(emailTemplateDrafts)
			.where(eq(emailTemplateDrafts.id, draft.id));
		assert.equal(saved.html, content.html);
		assert.equal(saved.pendingCreation, null);
		postMode = "timeout";
		await assert.rejects(
			publishTemplate(saved, "copy", actor),
			/Tiada respons/,
		);
		assert.equal(
			provider.get("dashboard-original")?.name,
			"Dashboard template",
		);
		assert.deepEqual(
			await resolveTemplateAssignment("institution_rejected"),
			defaultTemplateAssignment("institution_rejected"),
		);
		const before = posts;
		await assert.rejects(publishTemplate(saved, "copy", actor), /Semak hasil/);
		const published = await publishTemplate(saved, "reconcile", actor);
		assert.equal(posts, before);
		assert.equal(
			provider.get(published.draft.templateId ?? "")?.name,
			content.name,
		);
		assert.equal(
			(await resolveTemplateAssignment("institution_rejected")).templateId,
			published.draft.templateId,
		);
		postMode = "normal";
	},
);

void local(
	"a library template can be published before assignment and incompatible variables block assignment",
	async () => {
		const draft = await saveTemplateDraft(
			{ revision: 0 },
			{ ...content, event: null },
		);
		draftIds.push(draft.id);
		const published = (await publishTemplate(draft, "publish", actor)).draft;
		assert.ok(published.templateId);
		const candidate = await saveTemplateDraft(
			{ id: published.id, revision: published.revision },
			{
				...content,
				event: "bank_account_approved",
				html: '<a href="{{institutionLink}}">{{institutionName}}</a>',
			},
		);
		await assert.rejects(
			publishTemplate(candidate, "assign", actor),
			/institutionLink/,
		);
		assert.deepEqual(
			await resolveTemplateAssignment("bank_account_approved"),
			defaultTemplateAssignment("bank_account_approved"),
		);
	},
);
