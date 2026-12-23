import {
	type PublicInstitutionDetails,
	toPublicInstitution,
} from "@/lib/queries/public-institution";
import { catalogScope, type PartnerScope } from "./scopes";

type CatalogInstitution = Omit<
	PublicInstitutionDetails,
	"bankAccounts" | "approvedMonth"
> & {
	reviewedAt: Date | null;
	updatedAt: Date | null;
};
type PublicCatalogInstitution = Omit<CatalogInstitution, "reviewedAt"> &
	Pick<PublicInstitutionDetails, "approvedMonth">;
const cacheControl = "private, no-store";

function publicCatalogInstitution(
	institution: CatalogInstitution,
): PublicCatalogInstitution {
	const social = institution.socialMedia;
	return {
		...toPublicInstitution(institution),
		address: institution.address,
		isVerified: institution.isVerified,
		updatedAt: institution.updatedAt,
		approvedMonth: institution.reviewedAt?.toISOString().slice(0, 7) ?? null,
		socialMedia: social
			? {
					facebook: social.facebook,
					instagram: social.instagram,
					website: social.website,
				}
			: null,
	};
}

export function createCatalogHandler(dependencies: {
	authenticate: (
		authorization: string | null,
	) => Promise<{ partnerId: string; scopes: PartnerScope[] } | null>;
	consume: (partnerId: string) => Promise<boolean>;
	load: () => Promise<CatalogInstitution[]>;
}) {
	async function buildSnapshot() {
		const institutions = (await dependencies.load()).map(
			publicCatalogInstitution,
		);
		return JSON.stringify({
			version: 1,
			generatedAt: new Date().toISOString(),
			institutions,
		});
	}

	const error = (
		message: string,
		status: number,
		headers?: Record<string, string>,
	) =>
		Response.json(
			{ error: message },
			{ status, headers: { "Cache-Control": cacheControl, ...headers } },
		);

	return async function getCatalog(request: Request) {
		try {
			const credential = await dependencies.authenticate(
				request.headers.get("authorization"),
			);
			if (!credential)
				return error("Invalid credential", 401, {
					"WWW-Authenticate": "Bearer",
				});
			if (!credential.scopes.includes(catalogScope))
				return error("Insufficient scope", 403);
			if (!(await dependencies.consume(credential.partnerId))) {
				return error("Catalog rate limit exceeded", 429, {
					"Retry-After": "3600",
				});
			}

			// Next handles wire compression. App Router strips Content-Encoding
			// from handler responses before passing the body to its HTTP server.
			return new Response(await buildSnapshot(), {
				headers: {
					"Cache-Control": cacheControl,
					"Content-Type": "application/json",
					Vary: "Accept-Encoding",
				},
			});
		} catch {
			return error("Catalog temporarily unavailable", 503);
		}
	};
}
