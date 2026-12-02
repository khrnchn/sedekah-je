"use client";

import { lazy, Suspense, useState } from "react";
import { ListItemSkeleton } from "@/components/layout/user-page-components";
import { MobileProgressiveLoader } from "@/components/progressive-loader";
import { EditRejectedSheetWrapper } from "./edit-rejected-sheet-wrapper";
import { PendingSubmissionSheet } from "./pending-submission-sheet";

const ContributionList = lazy(() =>
	import("./contribution-list").then((module) => ({
		default: module.ContributionList,
	})),
);

interface Contribution {
	id: string;
	name: string;
	date: string;
	status: string;
	type: string;
	slug: string;
}

interface LazyContributionListProps {
	contributions: Contribution[];
}

export function LazyContributionList({
	contributions,
}: LazyContributionListProps) {
	const [editInstitutionId, setEditInstitutionId] = useState<string | null>(
		null,
	);
	const [pendingInstitutionId, setPendingInstitutionId] = useState<
		string | null
	>(null);

	return (
		<>
			<MobileProgressiveLoader
				fallback={<ListItemSkeleton count={5} />}
				threshold={0.1}
			>
				<Suspense fallback={<ListItemSkeleton count={5} />}>
					<ContributionList
						contributions={contributions}
						onEditRejected={setEditInstitutionId}
						onViewPending={setPendingInstitutionId}
					/>
				</Suspense>
			</MobileProgressiveLoader>
			<EditRejectedSheetWrapper
				editInstitutionId={editInstitutionId}
				onClose={() => setEditInstitutionId(null)}
			/>
			<PendingSubmissionSheet
				institutionId={pendingInstitutionId}
				onClose={() => setPendingInstitutionId(null)}
			/>
		</>
	);
}
