import type { PartnerScope } from "./scopes";

const headers = { "Cache-Control": "private, no-store" };
const CREDENTIAL_CHECKS_PER_HOUR = 60;

export function createCredentialCheckHandler(dependencies: {
	authenticate: (authorization: string | null) => Promise<{
		partnerId: string;
		scopes: PartnerScope[];
		expiresAt: Date;
	} | null>;
	consume: (partnerId: string, limit: number) => Promise<boolean>;
}) {
	return async function getCredentialStatus(request: Request) {
		try {
			const credential = await dependencies.authenticate(
				request.headers.get("authorization"),
			);
			if (!credential) {
				return Response.json(
					{ valid: false },
					{
						status: 401,
						headers: { ...headers, "WWW-Authenticate": "Bearer" },
					},
				);
			}
			if (
				!(await dependencies.consume(
					credential.partnerId,
					CREDENTIAL_CHECKS_PER_HOUR,
				))
			) {
				return Response.json(
					{ error: "Credential check rate limit exceeded" },
					{
						status: 429,
						headers: { ...headers, "Retry-After": "3600" },
					},
				);
			}
			return Response.json(
				{
					valid: true,
					scopes: credential.scopes,
					expiresAt: credential.expiresAt,
				},
				{ headers },
			);
		} catch {
			return Response.json(
				{ error: "Credential check temporarily unavailable" },
				{ status: 503, headers },
			);
		}
	};
}
