import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import PageFooter from "@/components/layout/page-footer";
import PageHeader from "@/components/layout/page-header";
import { Header } from "@/components/shared/header";
import PageSection from "@/components/shared/page-section";
import { ApplicationForm } from "./application-form";

export const metadata: Metadata = { title: "Partner application" };

export default async function PartnerApplicationPage() {
	const session = await auth.api.getSession({ headers: await headers() });
	if (!session) {
		redirect("/auth?next=%2Fpartners%2Fapply&reason=partner_application");
	}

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
