import type { Metadata } from "next";
import { RecordPanel } from "../rekod/record-panel";

import PageHeader from "@/components/layout/page-header";
import { UserLayout } from "@/components/layout/user-layout";

import { QrSelection } from "./qr-selection";
import { SavedInstitutionsList } from "./saved-institutions-list";

const title = "Simpan QR dan Rekod Sedekah | Sedekah Je";
const description =
	"Simpan QR institusi pilihan, muat turun beberapa QR serentak dan catat sedekah harian anda.";
const images = [
	{
		url: "https://sedekah.je/og/simpan.png",
		width: 1200,
		height: 630,
		type: "image/png",
		alt: "Simpan QR. Rekod sedekah. Kalendar sedekah dan kad Masjid Negara di Sedekah Je.",
	},
];

export const metadata: Metadata = {
	title: "Institusi Disimpan",
	description,
	openGraph: {
		type: "website",
		siteName: "Sedekah Je",
		locale: "ms_MY",
		title,
		description,
		images,
		url: "https://sedekah.je/simpan",
	},
	twitter: {
		card: "summary_large_image",
		site: "@asdfghjkhairin",
		creator: "@asdfghjkhairin",
		title,
		description,
		images,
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
