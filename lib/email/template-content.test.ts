import assert from "node:assert/strict";
import { test } from "node:test";
import {
	previewTemplate,
	validateTemplateContent,
} from "@/lib/email/template-content";

const bankContent = {
	subject: "Kelulusan {{ institutionName }}",
	html: '<p>{{ institutionName }}</p><a href="{{institutionLink}}">Lihat</a>',
	plainText: "Lihat {{ institutionLink }}",
};

void test("bank templates require both placeholders in the body and reject other events' values", () => {
	const validate = (content: typeof bankContent) =>
		validateTemplateContent(content, "bank_account_approved");
	assert.equal(validate(bankContent), null);
	assert.match(
		validate({
			...bankContent,
			html: "{{ institutionName }}",
			plainText: "Lihat",
		}) ?? "",
		/institutionLink/,
	);
	assert.match(
		validate({ ...bankContent, html: "{{ adminNotes }}" }) ?? "",
		/adminNotes/,
	);
	assert.match(
		validate({ ...bankContent, html: "{{ institutionName | raw }}" }) ?? "",
		/simple variables/,
	);
	assert.match(validate({ ...bankContent, subject: "" }) ?? "", /subject/);
});

void test("preview renders sample subject, HTML and text in a restricted document", () => {
	const preview = previewTemplate(bankContent, "bank_account_approved");
	assert.equal(preview.subject, "Kelulusan Masjid Al-Hidayah");
	assert.ok(preview.html.includes('href="https://sedekah.je/masjid/contoh"'));
	assert.ok(preview.html.includes("default-src 'none'"));
	assert.equal(preview.plainText, "Lihat https://sedekah.je/masjid/contoh");
});
