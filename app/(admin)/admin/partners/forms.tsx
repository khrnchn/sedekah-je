"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createCredentialFormAction } from "@/lib/features/partners/credential-reveal";
import {
	type PartnerScope,
	partnerScopeLabels,
} from "@/lib/features/partners/scopes";
import { managePartnerCredential, reviewPartnerApplication } from "./actions";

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
