import Link from "next/link";
import PageHeader from "@/components/layout/page-header";

type LegalContentProps = {
	showTitle?: boolean;
};

export function LegalContent({ showTitle = true }: LegalContentProps) {
	return (
		<main className="mx-auto w-full max-w-7xl px-4 pb-12 pt-5 sm:px-6 sm:pt-8 lg:px-8 lg:pb-16">
			{showTitle && (
				<PageHeader
					title="Privacy & Terms"
					description="Last updated: February 23, 2026"
					className="mb-8"
				/>
			)}

			<div className="max-w-3xl space-y-8 text-sm leading-7 text-foreground/90 sm:text-base [&_h2]:text-lg [&_h2]:font-bold [&_h2]:tracking-[-0.015em] [&_h2]:text-foreground">
				<section className="space-y-2">
					<h2>Privacy Policy</h2>
					<p>
						SedekahJe collects limited account and usage data to operate the
						service, improve product quality, and protect the platform.
					</p>
					<p>
						We may process information such as name, email, profile image,
						contribution records, and technical logs (for example browser, IP,
						and request metadata).
					</p>
					<p>
						We do not sell personal data. Data may be shared with infrastructure
						providers used to run the service (for example hosting, database,
						storage, analytics, and authentication providers).
					</p>
					<p>
						To request account/data deletion or privacy-related support, contact{" "}
						<Link href="mailto:ask@sedekah.je" className="text-primary">
							ask@sedekah.je
						</Link>
						.
					</p>
				</section>

				<section className="space-y-2">
					<h2>Terms of Service</h2>
					<p>
						By using sedekah.je, you agree to use the service lawfully and not
						abuse, disrupt, or attempt unauthorized access to the platform.
					</p>
					<p>
						Contributed content (including QR references and institution data)
						must be accurate to the best of your knowledge. We may moderate,
						update, or remove submissions at our discretion.
					</p>
					<p>
						The service is provided on an &quot;as is&quot; basis without
						warranties. To the maximum extent permitted by law, SedekahJe is not
						liable for indirect or consequential losses arising from use of the
						service.
					</p>
					<p>
						These terms may be updated from time to time. Continued use after
						changes means acceptance of the updated terms.
					</p>
				</section>

				<section className="space-y-2">
					<h2>Contact</h2>
					<p>
						For legal, privacy, or compliance questions, contact{" "}
						<Link href="mailto:ask@sedekah.je" className="text-primary">
							ask@sedekah.je
						</Link>
						.
					</p>
				</section>
			</div>
		</main>
	);
}
