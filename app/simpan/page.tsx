import type { Metadata } from "next";
import { UserLayout } from "@/components/layout/user-layout";
import { SavedInstitutionsList } from "./saved-institutions-list";

export const metadata: Metadata = {
	title: "Institusi Disimpan",
	description:
		"Senarai kod QR institusi yang anda simpan pada peranti ini, sedia untuk diimbas bila-bila masa.",
	openGraph: {
		title: "Institusi Disimpan | Sedekah Je",
		description:
			"Senarai kod QR institusi yang anda simpan pada peranti ini, sedia untuk diimbas bila-bila masa.",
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
			description="Kod QR yang anda simpan pada peranti ini, sedia untuk diimbas bila-bila masa."
		>
			<SavedInstitutionsList />
		</UserLayout>
	);
}
