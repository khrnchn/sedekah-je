import { count, isNull } from "drizzle-orm";
import { Suspense } from "react";
import { getPendingBankAccountsCount } from "@/app/(admin)/admin/bank-accounts/_lib/queries";
import { getPendingClaimRequestsCount } from "@/app/(admin)/admin/claim-requests/_lib/queries";
import {
	getApprovedInstitutionsCount,
	getPendingInstitutionsCount,
	getRejectedInstitutionsCount,
} from "@/app/(admin)/admin/institutions/_lib/queries";
import { getPendingExistingQuestAttemptsCount } from "@/app/(admin)/admin/quest/_lib/queries";
import { getOpenQrReportsCount } from "@/app/(admin)/admin/reports/_lib/queries";
import { Badge } from "@/components/ui/badge";
import { db } from "@/db";
import { suggestions } from "@/db/schema";
import { getTotalUsersCount } from "@/lib/queries/users";

// Async badge components that stream in
async function PendingBadge() {
	try {
		const count = await getPendingInstitutionsCount();
		if (count === 0) return <></>;
		return <Badge variant="destructive">{count}</Badge>;
	} catch {
		return <></>;
	}
}

async function ApprovedBadge() {
	try {
		const count = await getApprovedInstitutionsCount();
		if (count === 0) return <></>;
		return <Badge variant="success">{count}</Badge>;
	} catch {
		return <></>;
	}
}

async function RejectedBadge() {
	try {
		const count = await getRejectedInstitutionsCount();
		if (count === 0) return <></>;
		return <Badge variant="destructive">{count}</Badge>;
	} catch {
		return <></>;
	}
}

async function ClaimsBadge() {
	try {
		const count = await getPendingClaimRequestsCount();
		if (count === 0) return <></>;
		return <Badge variant="destructive">{count}</Badge>;
	} catch {
		return <></>;
	}
}

async function ReportsBadge() {
	try {
		const count = await getOpenQrReportsCount();
		if (count === 0) return <></>;
		return <Badge variant="destructive">{count}</Badge>;
	} catch {
		return <></>;
	}
}

async function BankAccountsBadge() {
	try {
		const count = await getPendingBankAccountsCount();
		if (count === 0) return <></>;
		return <Badge variant="destructive">{count}</Badge>;
	} catch {
		return <></>;
	}
}

async function QuestAttemptsBadge() {
	try {
		const count = await getPendingExistingQuestAttemptsCount();
		if (count === 0) return <></>;
		return <Badge variant="destructive">{count}</Badge>;
	} catch {
		return <></>;
	}
}

async function UsersBadge() {
	try {
		const count = await getTotalUsersCount();
		if (count === 0) return <></>;
		return <Badge variant="success">{count}</Badge>;
	} catch {
		return <></>;
	}
}

async function SuggestionsBadge() {
	try {
		const [row] = await db
			.select({ count: count() })
			.from(suggestions)
			.where(isNull(suggestions.reviewedAt));
		if (!row?.count) return <></>;
		return <Badge variant="destructive">{row.count}</Badge>;
	} catch {
		return <></>;
	}
}

// Placeholder badge for loading state
function BadgePlaceholder() {
	return <div className="h-5 w-6 animate-pulse rounded bg-muted" />;
}

// Exported components with Suspense boundaries
export function AsyncPendingBadge() {
	return (
		<Suspense fallback={<BadgePlaceholder />}>
			<PendingBadge />
		</Suspense>
	);
}

export function AsyncApprovedBadge() {
	return (
		<Suspense fallback={<BadgePlaceholder />}>
			<ApprovedBadge />
		</Suspense>
	);
}

export function AsyncRejectedBadge() {
	return (
		<Suspense fallback={<BadgePlaceholder />}>
			<RejectedBadge />
		</Suspense>
	);
}

export function AsyncClaimsBadge() {
	return (
		<Suspense fallback={<BadgePlaceholder />}>
			<ClaimsBadge />
		</Suspense>
	);
}

export function AsyncReportsBadge() {
	return (
		<Suspense fallback={<BadgePlaceholder />}>
			<ReportsBadge />
		</Suspense>
	);
}

export function AsyncBankAccountsBadge() {
	return (
		<Suspense fallback={<BadgePlaceholder />}>
			<BankAccountsBadge />
		</Suspense>
	);
}

export function AsyncQuestAttemptsBadge() {
	return (
		<Suspense fallback={<BadgePlaceholder />}>
			<QuestAttemptsBadge />
		</Suspense>
	);
}

export function AsyncSuggestionsBadge() {
	return (
		<Suspense fallback={<BadgePlaceholder />}>
			<SuggestionsBadge />
		</Suspense>
	);
}

export function AsyncUsersBadge() {
	return (
		<Suspense fallback={<BadgePlaceholder />}>
			<UsersBadge />
		</Suspense>
	);
}
