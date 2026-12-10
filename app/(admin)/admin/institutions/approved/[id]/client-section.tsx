"use client";

import { Loader2, Undo2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { GoogleMapsProvider } from "@/components/map/google-maps-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { env } from "@/env";
import type { ApprovalEmailSummary } from "@/lib/email/approval-status";
import type { supportedPayments } from "@/lib/institution-constants";
import InstitutionReviewForm, {
	type ReviewFormHandle,
} from "../../_components/institution-review-form";
import QrPanel from "../../_components/qr-panel";
import ReviewInfoCard from "../../_components/review-info-card";
import { ApprovalEmailStatus } from "../approval-email-status";
import { UndoApprovalDialog } from "../undo-approval-dialog";

type Props = {
	institution: {
		id: number;
		name: string;
		qrContent: string | null;
		supportedPayment: (typeof supportedPayments)[number][] | null;
		qrImage: string | null;
		contributorRemarks?: string | null;
		sourceUrl?: string | null;
		reviewedAt: Date | null;
		reviewedBy: string | null;
		reviewerName: string | null;
		adminNotes: string | null;
		[key: string]: unknown;
	};
	approvalEmail: ApprovalEmailSummary | null;
	version: string;
};

export default function ClientSection({
	institution,
	approvalEmail,
	version,
}: Props) {
	const router = useRouter();
	const formRef = useRef<ReviewFormHandle | null>(null);
	const [isSaving, setIsSaving] = useState(false);

	async function save() {
		if (!formRef.current) return;
		setIsSaving(true);
		const saved = await formRef.current.save();
		setIsSaving(false);
		if (saved) {
			toast.success("Changes saved");
			router.refresh();
		}
	}

	const apiKey = env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
	const content = (
		<>
			<div className="sticky top-0 z-10 mb-6 border-b bg-background/95 py-4 backdrop-blur supports-[backdrop-filter]:bg-background/60">
				<div className="flex flex-wrap items-center gap-2">
					<Badge className="mr-auto bg-green-600 hover:bg-green-600">
						Approved
					</Badge>
					<UndoApprovalDialog
						institutionId={institution.id}
						institutionName={institution.name}
						onSuccess={() => router.push("/admin/institutions/approved")}
						trigger={
							<Button variant="destructive" disabled={isSaving}>
								<Undo2Icon className="mr-2 h-4 w-4" />
								Undo approval
							</Button>
						}
					/>
					<Button onClick={save} disabled={isSaving}>
						{isSaving ? (
							<Loader2 className="mr-2 h-4 w-4 animate-spin" />
						) : null}
						Save
					</Button>
				</div>
			</div>

			<div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
				<div className="lg:col-span-2">
					<InstitutionReviewForm
						institution={{
							...institution,
							sourceUrl: institution.sourceUrl ?? undefined,
							contributorRemarks: institution.contributorRemarks ?? undefined,
						}}
						ref={formRef}
						version={version}
						editableQrContent
					>
						<ReviewInfoCard
							status="approved"
							reviewerName={institution.reviewerName ?? institution.reviewedBy}
							reviewedAt={institution.reviewedAt}
							adminNotes={institution.adminNotes}
						>
							<div className="space-y-1.5">
								<div className="text-sm font-medium">Approval email</div>
								<div className="rounded-md border bg-muted/40 p-3">
									<ApprovalEmailStatus
										institutionId={institution.id}
										email={approvalEmail}
										detailed
									/>
								</div>
							</div>
						</ReviewInfoCard>
					</InstitutionReviewForm>
				</div>
				<div className="lg:col-span-1">
					<QrPanel
						institutionId={institution.id}
						qrContent={institution.qrContent}
						qrImage={institution.qrImage}
						supportedPayment={institution.supportedPayment}
						formRef={formRef}
					/>
				</div>
			</div>
		</>
	);

	return apiKey ? (
		<GoogleMapsProvider apiKey={apiKey}>{content}</GoogleMapsProvider>
	) : (
		content
	);
}
