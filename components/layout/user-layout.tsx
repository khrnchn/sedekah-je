import PageFooter from "@/components/layout/page-footer";
import PageHeader from "@/components/layout/page-header";
import { UserOnboardingTour } from "@/components/onboarding/user-onboarding-tour";
import { PWAInstallPrompt } from "@/components/pwa-touch-enhancements";
import { Header } from "@/components/shared/header";
import PageSection from "@/components/shared/page-section";

interface UserBreadcrumbItem {
	label: string;
	href?: string;
}

interface UserLayoutProps {
	children: React.ReactNode;
	title?: string;
	description?: string;
	breadcrumbs?: UserBreadcrumbItem[];
	fullWidth?: boolean;
	pageSection?: boolean;
}

// Main UserLayout server component with hybrid approach
export function UserLayout({
	children,
	title,
	description,
	fullWidth = false,
	pageSection = true,
}: UserLayoutProps) {
	const content = (
		<div className="space-y-8">
			{title && <PageHeader title={title} description={description} />}
			{children}
		</div>
	);

	return (
		<>
			<Header compactMobileBrand={Boolean(title || description)} />
			<UserOnboardingTour />
			<main className="flex-1">
				{pageSection ? (
					<PageSection className={fullWidth ? "max-w-none" : ""}>
						{content}
					</PageSection>
				) : (
					<div
						className={
							fullWidth ? "" : "mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8"
						}
					>
						{content}
					</div>
				)}
			</main>
			<PageFooter />
			<PWAInstallPrompt />
		</>
	);
}
