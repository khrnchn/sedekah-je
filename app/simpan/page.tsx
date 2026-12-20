import type { Metadata } from "next";
import { RecordPanel } from "../rekod/record-panel";

import PageHeader from "@/components/layout/page-header";
import { UserLayout } from "@/components/layout/user-layout";

import { QrSelection } from "./qr-selection";
import { SavedInstitutionsList } from "./saved-institutions-list";

export const metadata: Metadata = {
	title: "Institusi Disimpan",
	description:
		"Senarai institusi yang anda simpan pada peranti ini. Lihat kod QR terkini.",
	openGraph: {
		title: "Institusi Disimpan | Sedekah Je",
		description:
			"Senarai institusi yang anda simpan pada peranti ini. Lihat kod QR terkini.",
		url: "https://sedekah.je/simpan",
	},
	alternates: {
		canonical: "https://sedekah.je/simpan",
	},
};

export default function SavedInstitutionsPage() {
	return (
		<UserLayout>
			<PageHeader
				title="Institusi Disimpan"
				description="Sambungan internet diperlukan untuk melihat QR terkini."
				actions={
					<div className="flex flex-wrap gap-2">
						<QrSelection />
						<RecordPanel />
					</div>
				}
			/>
			<SavedInstitutionsList />
		</UserLayout>
	);
}
