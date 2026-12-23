import { type PartnerScope, submissionScope } from "./scopes";

export async function authorizePartnerSubmission(
	authorization: string | null,
	authenticate: (
		authorization: string,
	) => Promise<{ partnerId: string; scopes: PartnerScope[] } | null>,
	consume: (partnerId: string) => Promise<boolean>,
) {
	const credential = authorization ? await authenticate(authorization) : null;
	if (!credential) return { status: 401 } as const;
	if (!credential.scopes.includes(submissionScope))
		return { status: 403 } as const;
	if (!(await consume(credential.partnerId))) return { status: 429 } as const;
	return { status: 200, partnerId: credential.partnerId } as const;
}
