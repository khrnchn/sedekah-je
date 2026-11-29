import type { Metadata } from "next";
import PageFooter from "@/components/layout/page-footer";
import { LegalContent } from "@/components/legal-content";
import { Header } from "@/components/shared/header";

export const metadata: Metadata = {
	alternates: { canonical: "/terms" },
	title: "Terma Perkhidmatan",
	description: "Terma perkhidmatan sedekah.je",
};

export default function TermsPage() {
	return (
		<>
			<Header />
			<LegalContent />
			<PageFooter />
		</>
	);
}
