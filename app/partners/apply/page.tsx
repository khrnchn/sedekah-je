import type { Metadata } from "next";
import PageFooter from "@/components/layout/page-footer";
import PageHeader from "@/components/layout/page-header";
import { Header } from "@/components/shared/header";
import PageSection from "@/components/shared/page-section";
import { ApplicationForm } from "./application-form";

export const metadata: Metadata = { title: "Partner application" };

export default function PartnerApplicationPage() {
	return (
		<>
			<Header />
			<main>
				<PageSection className="max-w-2xl">
					<PageHeader
						title="Apply for partner access"
						description="Request API access to download the public catalog, submit new institutions for review, or both. Verify your contact email to complete the application."
					/>
					<ApplicationForm />
				</PageSection>
			</main>
			<PageFooter />
		</>
	);
}
