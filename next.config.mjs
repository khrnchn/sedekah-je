/** @type {import('next').NextConfig} */
const nextConfig = {
	experimental: {
		serverActions: {
			bodySizeLimit: "5mb",
		},
	},

	images: {
		remotePatterns: [
			{
				protocol: "https",
				hostname: "sedekah.je",
				pathname: "**",
				port: "",
			},
			{
				protocol: "https",
				hostname: "pub-713906db9ee448e4af59aa8fb2e44c84.r2.dev",
				pathname: "**",
				port: "",
			},
		],
	},

	webpack(config) {
		config.module.rules.push({
			test: /\.svg$/,
			// Package CSS (e.g. leaflet.fullscreen) references SVGs via url(), which must stay plain assets.
			exclude: /node_modules/,
			use: ["@svgr/webpack"],
		});

		return config;
	},

	turbopack: {
		rules: {
			"*.svg": {
				condition: { not: "foreign" },
				loaders: ["@svgr/webpack"],
				as: "*.js", // Import as JS for component use
			},
		},
		resolveAlias: {
			"~leaflet": "leaflet",
		},
	},

	async headers() {
		return [
			{
				source: "/qr/:path*",
				headers: [
					{
						// Allow public QR images from storage without sending credentials.
						key: "Cross-Origin-Embedder-Policy",
						value: "credentialless",
					},
					{
						key: "Cross-Origin-Opener-Policy",
						value: "same-origin",
					},
				],
			},
			{
				// Public QR embeds are meant to be framed by any site.
				source: "/embed/:path*",
				headers: [
					{
						key: "Content-Security-Policy",
						value: "frame-ancestors *",
					},
				],
			},
			{
				source: "/manifest.json",
				headers: [
					{
						key: "Cache-Control",
						value: "public, max-age=86400",
					},
				],
			},
		];
	},
};

export default nextConfig;
