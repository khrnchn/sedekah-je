import { AuthGateOverlay } from "@/components/auth/auth-gate-overlay";
import { UserLayout } from "@/components/layout/user-layout";
import SuggestionForm from "./form";

export const metadata = { title: "Peti Cadangan" };

export default function SuggestionsPage() {
	return (
		<UserLayout
			title="Peti Cadangan"
			description="Apa yang boleh kami tambah baik di sedekah.je?"
		>
			<div className="max-w-2xl">
				<AuthGateOverlay
					callbackURL="/cadangan"
					reason="suggestion"
					reopenLabel="Log masuk untuk hantar cadangan"
				>
					<SuggestionForm />
				</AuthGateOverlay>
			</div>
		</UserLayout>
	);
}
