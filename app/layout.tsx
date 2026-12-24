import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { headers } from "next/headers";
import Script from "next/script";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { DisclaimerModal } from "@/components/disclaimer";
import { QueryProvider } from "@/components/providers/query-provider";
import { ServiceWorkerRegistration } from "@/components/pwa/service-worker-registration";
import { ThemeProvider } from "@/components/theme-provider";
import { ThemeScript } from "@/components/theme-script";
import { Toaster } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";
import "./globals.css";

const jakarta = localFont({
	src: "./fonts/plus-jakarta-sans/PlusJakartaSans.woff2",
	weight: "200 800",
	style: "normal",
	display: "swap",
	variable: "--font-jakarta",
});
const PWA_THEME_COLOR = "#007d70";
const PWA_BACKGROUND_COLOR = "#f2fafb";

export const metadata: Metadata = {
	title: {
		default: "Sedekah Je - Platform Sedekah QR Malaysia",
		template: "%s | Sedekah Je",
	},
	description:
		"Platform digital untuk memudahkan sedekah ke masjid, surau dan institusi di Malaysia, dengan hanya satu imbasan QR.",
	keywords: [
		"sedekah",
		"sedekah qr",
		"sedekah jumaat",
		"sedekah malaysia",
		"sedekahje",
		"sedekah je",
		"sedekah qr",
		"sedekah je qr",
		"opensource sedekah qr",
		"sedekah malaysia",
		"sedekah malaysia qr",
		"sedekah malaysia qr codes",
		"senarai qr sedekah malaysia",
		"qr sedekah malaysia",
		"qr code sedekah malaysia",
		"derma digital",
		"pembayaran digital masjid",
		"sumbangan digital",
	],
	metadataBase: new URL("https://sedekah.je"),
	manifest: "/manifest.json",
	applicationName: "Sedekah Je",
	icons: {
		icon: [
			{ url: "/favicon.ico", sizes: "any" },
			{ url: "/pwa-64x64.png", sizes: "64x64", type: "image/png" },
			{ url: "/pwa-192x192.png", sizes: "192x192", type: "image/png" },
			{ url: "/pwa-512x512.png", sizes: "512x512", type: "image/png" },
		],
		apple: [
			{
				url: "/apple-touch-icon-180x180.png",
				sizes: "180x180",
				type: "image/png",
			},
		],
	},
	appleWebApp: {
		capable: true,
		statusBarStyle: "default",
		title: "Sedekah Je",
	},
	formatDetection: {
		telephone: false,
	},
	robots: {
		index: true,
		follow: true,
		googleBot: {
			index: true,
			follow: true,
			"max-video-preview": -1,
			"max-image-preview": "large",
			"max-snippet": -1,
		},
	},
	openGraph: {
		type: "website",
		url: "https://sedekah.je",
		title: "Sedekah Je",
		description:
			"Senarai QR code masjid, surau dan institusi di Malaysia yang dikumpul dan disumbang oleh komuniti",
		siteName: "Sedekah Je",
		images: [
			{
				url: "https://sedekah.je/sedekahje-og-compressed.png",
				width: 1200,
				height: 630,
			},
		],
		locale: "ms_MY",
		countryName: "Malaysia",
	},
	twitter: {
		card: "summary_large_image",
		site: "@asdfghjkhairin",
		creator: "@asdfghjkhairin",
		title: "Sedekah Je",
		description:
			"Senarai QR code masjid, surau dan institusi di Malaysia yang dikumpul dan disumbang oleh komuniti",
		images: "https://sedekah.je/sedekahje-twitter.png",
	},
	other: {
		"mobile-web-app-capable": "yes",
		"apple-mobile-web-app-capable": "yes",
		"apple-mobile-web-app-title": "Sedekah Je",
		"msapplication-TileColor": PWA_THEME_COLOR,
	},
};

export const viewport: Viewport = {
	colorScheme: "light dark",
	initialScale: 1,
	themeColor: [
		{ media: "(prefers-color-scheme: light)", color: PWA_THEME_COLOR },
		{ media: "(prefers-color-scheme: dark)", color: PWA_THEME_COLOR },
	],
	width: "device-width",
	viewportFit: "cover",
};

export default async function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	const nextHeaders = await headers();
	const pathname = nextHeaders.get("x-pathname");

	// opt out default layout for /qr/:slug
	if (pathname?.startsWith("/qr/")) {
		return (
			<html suppressHydrationWarning lang="ms">
				<body style={{ backgroundColor: PWA_BACKGROUND_COLOR }}>
					{children}
				</body>
			</html>
		);
	}

	// opt out default layout for /embed/:slug so host sites get no site chrome
	if (pathname?.startsWith("/embed/")) {
		return (
			<html lang="ms" className={jakarta.variable} suppressHydrationWarning>
				<body className={cn("bg-transparent", jakarta.className)}>
					{children}
				</body>
			</html>
		);
	}

	return (
		<html lang="ms" className={jakarta.variable} suppressHydrationWarning>
			<head>
				<ThemeScript />
				<Script
					id="json-ld"
					type="application/ld+json"
					dangerouslySetInnerHTML={{
						__html: JSON.stringify({
							"@context": "https://schema.org",
							"@type": "WebSite",
							name: "Sedekah Je",
							description:
								"Platform digital untuk memudahkan sedekah ke masjid, surau dan institusi di Malaysia",
							url: "https://sedekah.je",
							potentialAction: {
								"@type": "SearchAction",
								target: "https://sedekah.je/?search={search_term_string}",
								"query-input": "required name=search_term_string",
							},
						}),
					}}
				/>
				<Script
					defer
					src="https://static.cloudflareinsights.com/beacon.min.js"
					data-cf-beacon='{"token": "534a4d100b2745d2ac360d6c7ae16ead"}'
				/>
			</head>
			<body
				className={cn(
					"overscroll-y-none bg-background transition-colors duration-200 ease-in-out",
					jakarta.className,
				)}
			>
				<NuqsAdapter>
					<QueryProvider>
						<ThemeProvider
							attribute="class"
							defaultTheme="system"
							enableSystem
							disableTransitionOnChange
						>
							{children}
							<ServiceWorkerRegistration />
							<Toaster richColors />
							<DisclaimerModal />
						</ThemeProvider>
					</QueryProvider>
				</NuqsAdapter>
			</body>
		</html>
	);
}
