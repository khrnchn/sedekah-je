import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
	return {
		rules: {
			userAgent: "*",
			allow: "/",
			disallow: ["/admin", "/auth", "/my-contributions", "/api"],
		},
		sitemap: "https://sedekah.je/sitemap.xml",
	};
}
