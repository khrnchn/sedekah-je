"use client";

import { useRef } from "react";
import { GoogleMapsProvider } from "@/components/map/google-maps-provider";
import { env } from "@/env";
import type { supportedPayments } from "@/lib/institution-constants";
import InstitutionReviewForm, {
	type ReviewFormHandle,
} from "../../_components/institution-review-form";
import QrPanel from "../../_components/qr-panel";
import ReviewActions, { type QrDuplicate } from "./review-actions";

type Props = {
	institution: {
		id: number;
		name: string;
		qrContent: string | null;
		supportedPayment: (typeof supportedPayments)[number][] | null;
		qrImage: string | null;
		contributorName?: string | null;
		contributorId?: string | null;
		contributorEmail?: string | null;
		contributorRemarks?: string | null;
		sourceUrl?: string | null;
		createdAt?: Date;
		[key: string]: unknown;
	};
	prevId: number | null;
	nextId: number | null;
	position: number;
	total: number;
	includeAutomated: boolean;
	duplicate: QrDuplicate | null;
	version: string;
};

export default function ClientSection({
	institution,
	prevId,
	nextId,
	position,
	total,
	includeAutomated,
	duplicate,
	version,
}: Props) {
	const formRef = useRef<ReviewFormHandle | null>(null);

	const apiKey = env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
	const content = (
		<>
			<div className="sticky top-0 z-10 mb-6 border-b bg-background/95 py-4 backdrop-blur supports-[backdrop-filter]:bg-background/60">
				<ReviewActions
					institutionId={institution.id}
					institutionName={institution.name}
					contributorEmail={institution.contributorEmail ?? null}
					formRef={formRef}
					prevId={prevId}
					nextId={nextId}
					position={position}
					total={total}
					includeAutomated={includeAutomated}
					duplicate={duplicate}
					version={version}
				/>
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
					/>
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
