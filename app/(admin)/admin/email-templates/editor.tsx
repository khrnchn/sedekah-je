"use client";

import { useActionState, useState } from "react";
import { toast } from "sonner";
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
	const [showPreview, setShowPreview] = useState(true);
	const [state, action, pending] = useActionState<EditorState, FormData>(
		async (prev, form) => {
			const result = await editEmailTemplate(prev, form);
			if (result.status === "success") {
				if (form.get("operation") === "save") setSaved(content);
				if (result.message) toast.success(result.message);
			}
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
					<CardTitle>Template content</CardTitle>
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
								<Label htmlFor="template-event">Event</Label>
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
									<option value="">No event assigned</option>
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
								<Label htmlFor="template-name">Name</Label>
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
								<Label htmlFor="template-subject">Subject</Label>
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
								<Label htmlFor="template-text">Plain text</Label>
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
								Check the publish result to continue with this draft.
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
										Check publish status
									</Button>
									{pendingPublish === "create" && (
										<Button
											name="operation"
											value="release"
											variant="outline"
											disabled={pending}
										>
											Release draft if no copy exists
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
										Save draft
									</Button>
									<Button
										type="submit"
										name="operation"
										value={origin === "dashboard" ? "copy" : "publish"}
										disabled={pending || dirty || !initial.id}
									>
										{origin === "dashboard" ? "Publish as copy" : "Publish"}
									</Button>
									{templateId && content.event && (
										<Button
											type="submit"
											name="operation"
											value="assign"
											variant="outline"
											disabled={pending || dirty || !initial.id}
										>
											Use existing template for this event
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
								{showPreview ? "Close preview" : "Preview"}
							</Button>
						</div>
						{!pendingPublish && (
							<p className="text-sm text-muted-foreground">
								Saving a draft only stores your edits here. Publishing sends
								them to MailerSend
								{origin === "dashboard"
									? " as a new copy, because dashboard templates cannot be edited in place."
									: "."}{" "}
								Save before publishing.
							</p>
						)}
					</form>
				</CardContent>
			</Card>
			{preview && (
				<Card id="template-preview" className="min-w-0 self-start">
					<CardHeader>
						<CardTitle>Preview with sample data</CardTitle>
					</CardHeader>
					<CardContent className="grid min-w-0 gap-4">
						{notice && <p className="text-sm text-destructive">{notice}</p>}
						<p className="text-sm font-medium [overflow-wrap:anywhere]">
							{preview.subject}
						</p>
						<iframe
							title="Email HTML preview"
							sandbox=""
							srcDoc={preview.html}
							referrerPolicy="no-referrer"
							className="h-96 w-full rounded-md border bg-white focus-visible:ring-2 focus-visible:ring-ring"
						/>
						<div className="grid gap-2">
							<p className="text-sm font-medium">Plain text</p>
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
