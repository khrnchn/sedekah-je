import type { Metadata } from "next";
import { UserLayout } from "@/components/layout/user-layout";
import { SavedInstitutionsList } from "./saved-institutions-list";

export const metadata: Metadata = {
	title: "Institusi Disimpan",
	description:
		"Senarai institusi yang anda simpan pada peranti ini. Buka halaman institusi untuk melihat kod QR terkini.",
	openGraph: {
		title: "Institusi Disimpan | Sedekah Je",
		description:
			"Senarai institusi yang anda simpan pada peranti ini. Buka halaman institusi untuk melihat kod QR terkini.",
		url: "https://sedekah.je/simpan",
	},
	alternates: {
		canonical: "https://sedekah.je/simpan",
	},
};

export default function SavedInstitutionsPage() {
	return (
		<UserLayout
			title="Institusi Disimpan"
			description="Simpanan kekal pada peranti ini. Buka halaman institusi dalam talian untuk melihat kod QR terkini."
		>
			<SavedInstitutionsList />
		</UserLayout>
	);
}
