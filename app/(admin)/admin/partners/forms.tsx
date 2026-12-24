"use client";

import { useActionState, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createCredentialFormAction } from "@/lib/features/partners/credential-reveal";
import {
	type PartnerScope,
	partnerScopeLabels,
} from "@/lib/features/partners/scopes";
import {
	managePartnerCredential,
	managePartnerWebhook,
	resendWebhookDelivery,
	reviewPartnerApplication,
} from "./actions";

export function ReviewApplicationForm({
	id,
	requestedScopes,
}: {
	id: string;
	requestedScopes: PartnerScope[];
}) {
	const [message, action, pending] = useActionState(
		reviewPartnerApplication,
		"",
	);
	return (
		<form action={action} className="space-y-2">
			<input type="hidden" name="id" value={id} />
			<fieldset className="space-y-2">
				<legend className="text-sm font-medium">
					Approve requested scopes
				</legend>
				{requestedScopes.map((scope) => (
					<label
						key={scope}
						className="flex items-start gap-2.5 rounded-lg border bg-background p-3 text-sm"
					>
						<input
							className="mt-0.5 size-4 shrink-0 accent-primary"
							type="checkbox"
							name="approvedScopes"
							value={scope}
						/>
						<span>
							{partnerScopeLabels[scope]}{" "}
							<code className="block text-xs text-muted-foreground">
								{scope}
							</code>
						</span>
					</label>
				))}
			</fieldset>
			<div className="space-y-2">
				<Label htmlFor={`review-reason-${id}`}>
					Review reason (required for rejection)
				</Label>
				<Input id={`review-reason-${id}`} name="reason" maxLength={500} />
			</div>
			<div className="flex flex-wrap gap-2">
				<Button
					type="submit"
					name="decision"
					value="approved"
					disabled={pending}
				>
					Approve application
				</Button>
				<Button
					type="submit"
					name="decision"
					value="rejected"
					variant="outline"
					disabled={pending}
				>
					Reject application
				</Button>
			</div>
			<output className="block text-sm text-muted-foreground">{message}</output>
		</form>
	);
}

export function ManageCredentialForm({
	partnerId,
	credentialId,
	approvedScopes,
}: {
	partnerId: string;
	credentialId: string | null;
	approvedScopes: PartnerScope[];
}) {
	const [token, setToken] = useState<string | null>(null);
	const [message, setMessage] = useState("");
	const action = createCredentialFormAction(
		managePartnerCredential,
		setToken,
		setMessage,
	);

	return (
		<div className="space-y-2">
			<form action={action} className="space-y-2">
				<input type="hidden" name="partnerId" value={partnerId} />
				{credentialId && (
					<input type="hidden" name="credentialId" value={credentialId} />
				)}
				<div className="rounded-lg border bg-background p-3 text-sm">
					<p className="font-medium">Approved key scopes</p>
					<ul className="mt-1 space-y-1">
						{approvedScopes.map((scope) => (
							<li key={scope} className="break-all font-mono text-xs">
								<input type="hidden" name="scopes" value={scope} />
								{scope}
							</li>
						))}
					</ul>
				</div>

				<div className="max-w-xs space-y-2">
					<Label htmlFor={`credential-days-${partnerId}`}>
						Expires after (days)
					</Label>
					<Input
						id={`credential-days-${partnerId}`}
						name="days"
						type="number"
						min={1}
						max={365}
						step={1}
						required
					/>
				</div>
				<CredentialButtons hasCredential={Boolean(credentialId)} />
				{credentialId && (
					<p className="text-sm text-muted-foreground">
						Revoking the key clears the webhook URL and cancels queued
						deliveries.
					</p>
				)}
			</form>
			<output className="block text-sm text-muted-foreground">{message}</output>
			{token && (
				<div className="space-y-2">
					<code className="block select-all break-all rounded-lg border bg-muted p-3 text-sm">
						{token}
					</code>
					<Button
						type="button"
						variant="outline"
						onClick={() => setToken(null)}
					>
						Hide key
					</Button>
				</div>
			)}
		</div>
	);
}

function CredentialButtons({ hasCredential }: { hasCredential: boolean }) {
	const { pending } = useFormStatus();
	return (
		<div className="flex flex-wrap gap-2">
			<Button
				type="submit"
				name="event"
				value={hasCredential ? "rotated" : "issued"}
				disabled={pending}
			>
				{hasCredential ? "Rotate key" : "Issue key"}
			</Button>
			{hasCredential && (
				<Button
					type="submit"
					name="event"
					value="revoked"
					variant="destructive"
					formNoValidate
					disabled={pending}
				>
					Revoke key
				</Button>
			)}
		</div>
	);
}

export function ManageWebhookForm({
	partnerId,
	endpoint,
}: {
	partnerId: string;
	endpoint: { id: string; url: string } | undefined;
}) {
	const [secret, setSecret] = useState<string | null>(null);
	const [message, setMessage] = useState("");
	const action = createCredentialFormAction(
		managePartnerWebhook,
		setSecret,
		setMessage,
	);

	return (
		<div className="space-y-2">
			<form action={action} className="space-y-2" key={endpoint?.id}>
				<input type="hidden" name="partnerId" value={partnerId} />
				{endpoint && (
					<input type="hidden" name="endpointId" value={endpoint.id} />
				)}
				<Label htmlFor={`webhook-url-${partnerId}`}>Webhook URL</Label>
				<Input
					id={`webhook-url-${partnerId}`}
					type="url"
					name="url"
					placeholder="https://partner.example/webhooks"
					defaultValue={endpoint?.url}
					maxLength={2048}
					required
				/>
				<WebhookButtons configured={Boolean(endpoint)} />
			</form>
			<output className="block text-sm text-muted-foreground">{message}</output>
			{secret && (
				<div className="space-y-2">
					<code className="block select-all break-all rounded-lg border bg-muted p-3 text-sm">
						{secret}
					</code>
					<Button
						type="button"
						variant="outline"
						onClick={() => setSecret(null)}
					>
						Hide secret
					</Button>
				</div>
			)}
		</div>
	);
}

function WebhookButtons({ configured }: { configured: boolean }) {
	const { pending } = useFormStatus();
	return (
		<div className="flex flex-wrap gap-2">
			<Button type="submit" name="event" value="save" disabled={pending}>
				Save URL
			</Button>
			{configured && (
				<>
					<Button
						type="submit"
						name="event"
						value="rotate"
						variant="outline"
						formNoValidate
						disabled={pending}
					>
						Rotate signing secret
					</Button>
					<Button
						type="submit"
						name="event"
						value="clear"
						variant="destructive"
						formNoValidate
						disabled={pending}
					>
						Clear webhook
					</Button>
				</>
			)}
		</div>
	);
}

export function ResendWebhookForm({
	partnerId,
	eventId,
}: {
	partnerId: string;
	eventId: string;
}) {
	const [message, action, pending] = useActionState(resendWebhookDelivery, "");
	return (
		<form action={action} className="flex flex-wrap items-center gap-2">
			<input type="hidden" name="partnerId" value={partnerId} />
			<input type="hidden" name="eventId" value={eventId} />
			<Button size="sm" variant="outline" type="submit" disabled={pending}>
				Resend
			</Button>
			<output className="text-sm text-muted-foreground">{message}</output>
		</form>
	);
}

export function WebhookSetupPrompt({
	partnerId,
	prompt,
}: {
	partnerId: string;
	prompt: string;
}) {
	const preview = useRef<HTMLTextAreaElement>(null);
	const [message, setMessage] = useState("");
	const id = `webhook-setup-${partnerId}`;
	return (
		<div className="space-y-2">
			<Label htmlFor={id}>Setup prompt preview</Label>
			<Textarea id={id} ref={preview} readOnly value={prompt} rows={7} />
			<div className="flex flex-wrap items-center gap-2">
				<Button
					type="button"
					variant="outline"
					onClick={async () => {
						try {
							await navigator.clipboard.writeText(prompt);
							setMessage("Setup prompt copied.");
						} catch {
							preview.current?.focus();
							preview.current?.select();
							setMessage("The prompt is selected. Copy it to your clipboard.");
						}
					}}
				>
					Copy setup prompt
				</Button>
				<output className="text-sm text-muted-foreground">{message}</output>
			</div>
		</div>
	);
}
