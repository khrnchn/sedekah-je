import type { Metadata } from "next";
import PageFooter from "@/components/layout/page-footer";
import { LegalContent } from "@/components/legal-content";
import { Header } from "@/components/shared/header";

export const metadata: Metadata = {
	alternates: { canonical: "/privacy" },
	title: "Dasar Privasi",
	description: "Dasar privasi sedekah.je",
};

export default function PrivacyPage() {
	return (
		<>
			<Header />
			<LegalContent />
			<PageFooter />
		</>
	);
}
