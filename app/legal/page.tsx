import type { Metadata } from "next";
import PageFooter from "@/components/layout/page-footer";
import { LegalContent } from "@/components/legal-content";
import { Header } from "@/components/shared/header";

export const metadata: Metadata = {
	alternates: { canonical: "/legal" },
	title: "Privasi & Terma",
	description: "Dasar privasi dan terma perkhidmatan sedekah.je",
};

export default function LegalPage() {
	return (
		<>
			<Header />
			<LegalContent />
			<PageFooter />
		</>
	);
}
