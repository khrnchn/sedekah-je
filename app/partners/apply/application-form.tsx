"use client";

import { useActionState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
	partnerScopes,
	partnerScopeLabels,
} from "@/lib/features/partners/scopes";
import { submitPartnerApplication, verifyPartnerApplication } from "./actions";

const messages: Record<string, string> = {
	"check-email":
		"Check your inbox for a verification code if this is a new application.",
	invalid:
		"Check your application details, including the website URL, expected request volume, and at least one scope.",
	limited: "Too many attempts. Try again later.",
	"sign-in-required": "Sign in again to continue your application.",
	unavailable:
		"Partner onboarding is temporarily unavailable. Try again later.",
	verified: "Email verified. Your application is in the review queue.",
	"invalid-code": "This code is invalid, expired, or already used.",
};

function Field({
	id,
	label,
	children,
}: {
	id: string;
	label: string;
	children: ReactNode;
}) {
	return (
		<div className="min-w-0 space-y-2">
			<Label htmlFor={id}>{label}</Label>
			{children}
		</div>
	);
}

export function ApplicationForm() {
	const [applyState, apply, applying] = useActionState(
		submitPartnerApplication,
		"",
	);
	const [verifyState, verify, verifying] = useActionState(
		verifyPartnerApplication,
		"",
	);

	if (verifyState === "verified") {
		return (
			<Card className="p-4 sm:p-6">
				<output className="block text-sm font-medium text-primary">
					{messages[verifyState]}
				</output>
			</Card>
		);
	}

	return (
		<div className="space-y-4">
			<Card>
				<CardHeader className="p-4 sm:p-6">
					<h2 className="text-lg font-semibold tracking-tight">
						Application details
					</h2>
				</CardHeader>
				<CardContent className="px-4 pb-4 sm:px-6 sm:pb-6">
					<form action={apply} className="space-y-5">
						<div className="grid gap-4 sm:grid-cols-2">
							<Field id="partner-organization" label="Organization">
								<Input
									id="partner-organization"
									name="organization"
									autoComplete="organization"
									required
									minLength={2}
									maxLength={150}
								/>
							</Field>
							<Field id="partner-app" label="App or project name">
								<Input
									id="partner-app"
									name="app"
									required
									minLength={2}
									maxLength={150}
								/>
							</Field>
							<Field id="partner-website" label="Website">
								<Input
									id="partner-website"
									name="website"
									type="url"
									autoComplete="url"
									required
									maxLength={500}
								/>
							</Field>
							<Field id="partner-email" label="Contact email">
								<Input
									id="partner-email"
									name="email"
									type="email"
									autoComplete="email"
									required
									maxLength={254}
								/>
							</Field>
						</div>
						<Field id="partner-useCase" label="Use case">
							<Textarea
								id="partner-useCase"
								name="useCase"
								required
								minLength={10}
								maxLength={2000}
							/>
						</Field>
						<Field
							id="partner-monthlyVolume"
							label="Expected requests per month"
						>
							<Input
								id="partner-monthlyVolume"
								name="monthlyVolume"
								type="number"
								required
								min={0}
								max={999999999}
								step={1}
							/>
						</Field>
						<fieldset className="space-y-2">
							<legend className="text-sm font-medium">Requested access</legend>
							{partnerScopes.map((scope) => (
								<label
									key={scope}
									className="flex items-start gap-2.5 rounded-lg border bg-background p-3 text-sm"
								>
									<input
										className="mt-0.5 size-4 shrink-0 accent-primary"
										type="checkbox"
										name="scopes"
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
						<Button
							className="w-full sm:w-auto"
							disabled={applying}
							type="submit"
						>
							{applying ? "Submitting…" : "Submit application"}
						</Button>
						{applyState && (
							<output className="block text-sm text-muted-foreground">
								{messages[applyState]}
							</output>
						)}
					</form>
				</CardContent>
			</Card>
			<Card>
				<CardHeader className="p-4 sm:p-6">
					<h2 className="text-lg font-semibold tracking-tight">
						Verify your email
					</h2>
				</CardHeader>
				<CardContent className="px-4 pb-4 sm:px-6 sm:pb-6">
					<form action={verify} className="space-y-3">
						<Field id="partner-code" label="Email verification code">
							<Input
								id="partner-code"
								name="code"
								required
								autoComplete="one-time-code"
								minLength={22}
								maxLength={22}
							/>
						</Field>
						<Button
							className="w-full sm:w-auto"
							disabled={verifying}
							variant="outline"
							type="submit"
						>
							{verifying ? "Verifying…" : "Verify email"}
						</Button>
						{verifyState && (
							<output className="block text-sm text-destructive">
								{messages[verifyState]}
							</output>
						)}
					</form>
				</CardContent>
			</Card>
		</div>
	);
}
