import { randomBytes, randomUUID } from "node:crypto";
import { digestSecret } from "./onboarding";
import { isPartnerScopeSet, type PartnerScope } from "./scopes";

export function createCredential(scopes: unknown, days: unknown, now: Date) {
	if (
		!isPartnerScopeSet(scopes) ||
		typeof days !== "string" ||
		!/^\d{1,3}$/.test(days)
	)
		return null;
	const lifetime = Number(days);
	if (lifetime < 1 || lifetime > 365) return null;

	const token = `sj_partner_${randomBytes(32).toString("base64url")}`;
	return {
		token,
		record: {
			id: randomUUID(),
			digest: digestSecret(token),
			scopes,
			expiresAt: new Date(now.getTime() + lifetime * 86_400_000),
		} as const,
	};
}

type Credential = {
	partnerId: string;
	scopes: PartnerScope[];
	expiresAt: Date;
	revokedAt: Date | null;
};

export async function checkCredential(
	authorization: string | null,
	find: (digest: string) => Promise<Credential | undefined>,
	now = new Date(),
) {
	const token = /^Bearer (sj_(?:partner|catalog)_[A-Za-z0-9_-]{43})$/i.exec(
		authorization ?? "",
	)?.[1];
	if (!token) return null;
	const credential = await find(digestSecret(token));
	if (
		!credential ||
		credential.revokedAt ||
		credential.expiresAt <= now ||
		!isPartnerScopeSet(credential.scopes)
	)
		return null;
	return {
		partnerId: credential.partnerId,
		scopes: credential.scopes,
		expiresAt: credential.expiresAt,
	};
}
