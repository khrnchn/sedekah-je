"use client";

import { Check, Loader2, X } from "lucide-react";
import Link from "next/link";
import { useActionState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { formatDateTime } from "@/lib/date-utils";
import { normalizeInstitutionCategory } from "@/lib/institution-categories";
import { type QuestReviewState, reviewQuestAttempt } from "./_lib/actions";
import type { QuestAttemptRow as QuestAttempt } from "./_lib/queries";

export function QuestAttemptsTable({ attempts }: { attempts: QuestAttempt[] }) {
	if (attempts.length === 0) {
		return (
			<div className="rounded-xl border border-dashed border-border p-10 text-center">
				<p className="text-sm font-medium text-foreground">
					No quest attempts to review.
				</p>
				<p className="mt-1 text-sm text-muted-foreground">
					When a hunter matches a mosque to an existing sedekah.je listing, it
					appears here for review.
				</p>
			</div>
		);
	}

	return (
		<div className="overflow-hidden rounded-xl border border-border bg-card">
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>Mosque</TableHead>
						<TableHead>Linked listing</TableHead>
						<TableHead>Hunter</TableHead>
						<TableHead>Submitted</TableHead>
						<TableHead className="text-right">Decision</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{attempts.map((attempt) => (
						<QuestAttemptRow key={attempt.id} attempt={attempt} />
					))}
				</TableBody>
			</Table>
		</div>
	);
}

function useReviewAction() {
	return useActionState<QuestReviewState, FormData>(
		async (prev, formData) => {
			const result = await reviewQuestAttempt(prev, formData);
			if (result.status === "success") {
				toast.success(result.message);
			} else if (result.status === "error") {
				toast.error(result.message);
			}
			return result;
		},
		{ status: "idle" },
	);
}

function QuestAttemptRow({ attempt }: { attempt: QuestAttempt }) {
	const [, approveAction, approvePending] = useReviewAction();
	const [, rejectAction, rejectPending] = useReviewAction();
	const pending = approvePending || rejectPending;

	return (
		<TableRow className="align-top">
			<TableCell>
				<div className="font-medium">{attempt.mosqueName}</div>
				<div className="text-xs text-muted-foreground">
					{attempt.mosqueAddress ?? attempt.mosqueDistrict}
				</div>
			</TableCell>
			<TableCell>
				<Link
					href={`/${normalizeInstitutionCategory(attempt.listingCategory)}/${attempt.listingSlug}`}
					target="_blank"
					className="font-medium underline underline-offset-4"
				>
					{attempt.listingName}
				</Link>
				<div className="text-xs text-muted-foreground">
					{attempt.listingAddress ?? attempt.listingCity}
				</div>
				{attempt.linkedMosqueName && (
					<p className="mt-2 text-xs font-medium text-destructive">
						Already linked to {attempt.linkedMosqueName}
					</p>
				)}
				<p className="mt-2 max-w-xs text-xs text-muted-foreground">
					No photo for existing listings. Compare the listing name and address
					with the mosque.
				</p>
			</TableCell>
			<TableCell>{attempt.hunterName ?? "Unknown"}</TableCell>
			<TableCell className="whitespace-nowrap">
				{formatDateTime(attempt.createdAt)}
			</TableCell>
			<TableCell>
				<div className="flex justify-end gap-2">
					<form action={approveAction}>
						<input type="hidden" name="id" value={attempt.id} />
						<input type="hidden" name="decision" value="approved" />
						<Button
							type="submit"
							size="sm"
							className="gap-1.5"
							disabled={pending}
						>
							{approvePending ? (
								<Loader2 className="size-3.5 animate-spin" aria-hidden />
							) : (
								<Check className="size-3.5" aria-hidden />
							)}
							Approve
						</Button>
					</form>
					<form action={rejectAction}>
						<input type="hidden" name="id" value={attempt.id} />
						<input type="hidden" name="decision" value="rejected" />
						<Button
							type="submit"
							size="sm"
							variant="outline"
							className="gap-1.5"
							disabled={pending}
						>
							{rejectPending ? (
								<Loader2 className="size-3.5 animate-spin" aria-hidden />
							) : (
								<X className="size-3.5" aria-hidden />
							)}
							Reject
						</Button>
					</form>
				</div>
			</TableCell>
		</TableRow>
	);
}
