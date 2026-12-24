export const catalogScope = "institutions:catalog:read";
export const submissionScope = "submissions:create";
export const partnerScopes = [catalogScope, submissionScope] as const;
export type PartnerScope = (typeof partnerScopes)[number];

export const partnerScopeLabels: Record<PartnerScope, string> = {
	[catalogScope]: "Read the public institution catalog",
	[submissionScope]: "Submit new institutions for review",
};

export function isPartnerScopeSet(value: unknown): value is PartnerScope[] {
	return (
		Array.isArray(value) &&
		value.length > 0 &&
		new Set(value).size === value.length &&
		value.every((scope) => partnerScopes.some((allowed) => allowed === scope))
	);
}
