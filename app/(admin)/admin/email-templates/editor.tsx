"use client";

import { useActionState, useState } from "react";
import {
	type EditorState,
	editEmailTemplate,
} from "@/app/(admin)/admin/email-templates/_lib/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
	type EmailEvent,
	emailEventDetails,
	emailEvents,
	mailerSendTemplateBodyLimit,
	previewTemplate,
	validateTemplateContent,
} from "@/lib/email/template-content";

export type TemplateEditorProps = {
	id?: string;
	templateId?: string;
	origin: "api" | "dashboard" | null;
	revision: number;
	pendingPublish: "create" | "update" | null;
	event: EmailEvent | null;
	name: string;
	subject: string;
	html: string;
	plainText: string;
};

export function TemplateEditor(initial: TemplateEditorProps) {
	const [content, setContent] = useState({
		event: initial.event,
		name: initial.name,
		subject: initial.subject,
		html: initial.html,
		plainText: initial.plainText,
	});
	const [saved, setSaved] = useState(content);
	const [showPreview, setShowPreview] = useState(false);
	const [state, action, pending] = useActionState<EditorState, FormData>(
		async (prev, form) => {
			const result = await editEmailTemplate(prev, form);
			if (result.status === "success" && form.get("operation") === "save")
				setSaved(content);
			return {
				...prev,
				...result,
				revision: result.revision ?? prev.revision,
				pendingPublish:
					result.pendingPublish === undefined
						? prev.pendingPublish
						: result.pendingPublish,
			};
		},
		{ status: "idle" },
	);
	const dirty = Object.keys(saved).some(
		(key) =>
			saved[key as keyof typeof saved] !== content[key as keyof typeof content],
	);
	const preview = showPreview ? previewTemplate(content, content.event) : null;
	const revision = state.revision ?? initial.revision;
	const pendingPublish =
		state.pendingPublish === undefined
			? initial.pendingPublish
			: state.pendingPublish;
	const origin = state.origin ?? initial.origin;
	const templateId = state.templateId ?? initial.templateId;
	const notice = showPreview
		? validateTemplateContent(content, content.event)
		: null;
	const sample = content.event
		? Object.keys(emailEventDetails[content.event].sample)
		: [];

	return (
		<div className="grid min-w-0 gap-4 xl:grid-cols-2">
			<Card className="min-w-0">
				<CardHeader>
					<CardTitle>Kandungan templat</CardTitle>
				</CardHeader>
				<CardContent>
					<form action={action} className="grid min-w-0 gap-4">
						{initial.id && <input type="hidden" name="id" value={initial.id} />}
						{templateId && (
							<input type="hidden" name="templateId" value={templateId} />
						)}
						<input type="hidden" name="revision" value={revision} />
						<fieldset
							disabled={pending || Boolean(pendingPublish)}
							className="grid min-w-0 gap-4"
						>
							<div className="grid gap-2">
								<Label htmlFor="template-event">Peristiwa</Label>
								<select
									id="template-event"
									name="event"
									className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
									value={content.event ?? ""}
									onChange={(e) => {
										const event = (e.target.value || null) as EmailEvent | null;
										setContent((current) => {
											const previousDefault =
												current.event &&
												emailEventDetails[current.event].subject;
											const subject =
												event &&
												(!current.subject ||
													current.subject === previousDefault)
													? emailEventDetails[event].subject
													: current.subject;
											return { ...current, event, subject };
										});
									}}
								>
									<option value="">Tiada penetapan peristiwa</option>
									{emailEvents.map((event) => (
										<option key={event} value={event}>
											{emailEventDetails[event].label}
										</option>
									))}
								</select>
								{sample.length > 0 && (
									<p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
										Pemboleh ubah tersedia{" "}
										{sample.map((name) => `{{ ${name} }}`).join(", ")}
									</p>
								)}
							</div>
							<div className="grid gap-2">
								<Label htmlFor="template-name">Nama</Label>
								<Input
									id="template-name"
									name="name"
									maxLength={50}
									required
									value={content.name}
									onChange={(e) => {
										const value = e.target.value;
										setContent((current) => ({ ...current, name: value }));
									}}
								/>
							</div>
							<div className="grid gap-2">
								<Label htmlFor="template-subject">Subjek</Label>
								<Input
									id="template-subject"
									name="subject"
									maxLength={255}
									value={content.subject}
									onChange={(e) => {
										const value = e.target.value;
										setContent((current) => ({ ...current, subject: value }));
									}}
								/>
							</div>
							<div className="grid gap-2">
								<Label htmlFor="template-html">HTML</Label>
								<Textarea
									id="template-html"
									name="html"
									className="min-h-40 font-mono"
									maxLength={mailerSendTemplateBodyLimit}
									value={content.html}
									onChange={(e) => {
										const value = e.target.value;
										setContent((current) => ({ ...current, html: value }));
									}}
								/>
							</div>
							<div className="grid gap-2">
								<Label htmlFor="template-text">Teks biasa</Label>
								<Textarea
									id="template-text"
									name="plainText"
									className="min-h-24"
									maxLength={mailerSendTemplateBodyLimit}
									value={content.plainText}
									onChange={(e) => {
										const value = e.target.value;
										setContent((current) => ({ ...current, plainText: value }));
									}}
								/>
							</div>
						</fieldset>
						{pendingPublish && (
							<p className="text-sm text-muted-foreground">
								Semak hasil penerbitan untuk meneruskan draf ini.
							</p>
						)}
						{state.message && (
							<p
								role={state.status === "error" ? "alert" : "status"}
								className={
									state.status === "error"
										? "text-sm text-destructive"
										: "text-sm text-muted-foreground"
								}
							>
								{state.message}
							</p>
						)}
						<div className="flex flex-wrap gap-2">
							{pendingPublish ? (
								<>
									<Button name="operation" value="reconcile" disabled={pending}>
										Semak status penerbitan
									</Button>
									{pendingPublish === "create" && (
										<Button
											name="operation"
											value="release"
											variant="outline"
											disabled={pending}
										>
											Bebaskan draf jika tiada salinan
										</Button>
									)}
								</>
							) : (
								<>
									<Button
										type="submit"
										name="operation"
										value="save"
										variant="outline"
										disabled={pending || (Boolean(initial.id) && !dirty)}
									>
										Simpan draf
									</Button>
									<Button
										type="submit"
										name="operation"
										value={origin === "dashboard" ? "copy" : "publish"}
										disabled={pending || dirty || !initial.id}
									>
										{origin === "dashboard"
											? "Terbitkan sebagai salinan"
											: "Terbitkan"}
									</Button>
									{templateId && content.event && (
										<Button
											type="submit"
											name="operation"
											value="assign"
											variant="outline"
											disabled={pending || dirty || !initial.id}
										>
											Tetapkan templat sedia ada
										</Button>
									)}
								</>
							)}
							<Button
								type="button"
								variant="outline"
								aria-expanded={showPreview}
								aria-controls="template-preview"
								onClick={() => setShowPreview(!showPreview)}
							>
								{showPreview ? "Tutup pratonton" : "Pratonton"}
							</Button>
						</div>
					</form>
				</CardContent>
			</Card>
			{preview && (
				<Card id="template-preview" className="min-w-0 self-start">
					<CardHeader>
						<CardTitle>Pratonton dengan data contoh</CardTitle>
					</CardHeader>
					<CardContent className="grid min-w-0 gap-4">
						{notice && <p className="text-sm text-destructive">{notice}</p>}
						<p className="text-sm font-medium [overflow-wrap:anywhere]">
							{preview.subject}
						</p>
						<iframe
							title="Pratonton HTML e-mel"
							sandbox=""
							srcDoc={preview.html}
							referrerPolicy="no-referrer"
							className="h-96 w-full rounded-md border bg-white focus-visible:ring-2 focus-visible:ring-ring"
						/>
						<div className="grid gap-2">
							<p className="text-sm font-medium">Teks biasa</p>
							<pre className="whitespace-pre-wrap rounded-md border bg-muted p-3 text-sm [overflow-wrap:anywhere]">
								{preview.plainText}
							</pre>
						</div>
					</CardContent>
				</Card>
			)}
		</div>
	);
}
