import { AuthGateOverlay } from "@/components/auth/auth-gate-overlay";
import PageFooter from "@/components/layout/page-footer";
import PageHeader from "@/components/layout/page-header";
import { Header } from "@/components/shared/header";
import PageSection from "@/components/shared/page-section";
import SuggestionForm from "./form";

export const metadata = { title: "Peti Cadangan" };

export default function SuggestionsPage() {
	return (
		<>
			<Header />
			<main>
				<PageSection className="max-w-2xl">
					<PageHeader
						title="Peti Cadangan"
						description="Apa yang boleh kami tambah baik di sedekah.je?"
					/>
					<AuthGateOverlay
						callbackURL="/cadangan"
						reason="suggestion"
						reopenLabel="Log masuk untuk hantar cadangan"
					>
						<SuggestionForm />
					</AuthGateOverlay>
				</PageSection>
			</main>
			<PageFooter />
		</>
	);
}
