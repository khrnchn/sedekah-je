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
					description="Last updated: November 30, 2026"
					className="mb-8"
				/>
			)}

			<div className="max-w-3xl space-y-8 text-sm leading-7 text-foreground/90 sm:text-base [&_h2]:text-lg [&_h2]:font-bold [&_h2]:tracking-[-0.015em] [&_h2]:text-foreground [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
				<section className="space-y-2">
					<h2>Privacy Policy</h2>
					<p>
						SedekahJe collects limited data to operate the service, review
						submitted QR codes, and protect the platform. We follow Malaysia's
						Personal Data Protection Act 2010 (PDPA).
					</p>
					<p>We process:</p>
					<ul>
						<li>
							Account: name, email, and profile image from Google sign-in.
						</li>
						<li>
							Contributions: QR images, institution details, institution
							location, and any remarks you submit.
						</li>
						<li>
							Technical: server logs and browser details such as IP address.
						</li>
					</ul>
				</section>

				<section className="space-y-2">
					<h2>What is shown publicly</h2>
					<p>
						Approved institutions, including their QR image and location, are
						public. The contributor leaderboard shows your first name, last-name
						initial, profile image, and number of approved QR codes. Your email
						is never shown.
					</p>
				</section>

				<section className="space-y-2">
					<h2>Third parties</h2>
					<p>
						We do not sell personal data. Data is shared only with services
						needed to run sedekah.je:
					</p>
					<ul>
						<li>Google: account sign-in.</li>
						<li>Cloudflare R2: QR image storage.</li>
						<li>
							Google Gemini: helps admins review submitted QR images and
							institution details.
						</li>
						<li>Telegram: sends submission details to admins for review.</li>
						<li>
							OpenStreetMap (Nominatim) and Google Maps: turn institution
							locations into addresses.
						</li>
						<li>MailerSend: email notifications when your QR is approved.</li>
						<li>Cloudflare Web Analytics: cookieless traffic analytics.</li>
						<li>
							PostHog: product analytics on how pages and QR codes are used.
						</li>
					</ul>
				</section>

				<section className="space-y-2">
					<h2>Your rights</h2>
					<p>
						You can request a copy of your data, correct it, or delete your
						account by contacting{" "}
						<Link href="mailto:ask@sedekah.je" className="text-primary">
							ask@sedekah.je
						</Link>
						. Account data is kept while your account is active. Approved
						institutions stay listed because they belong to the community.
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
						QR codes are listed by the community. Always check the recipient
						name in your banking app before paying. The service is provided on
						an &quot;as is&quot; basis without warranties. To the maximum extent
						permitted by law, SedekahJe is not liable for indirect or
						consequential losses arising from use of the service.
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
