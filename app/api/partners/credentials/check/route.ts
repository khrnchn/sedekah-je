import { createCredentialCheckHandler } from "@/lib/features/partners/credential-check";
import {
	authenticatePartner,
	consumePartnerRate,
} from "@/lib/features/partners/store";

export const GET = createCredentialCheckHandler({
	authenticate: authenticatePartner,
	consume: (partnerId, limit) =>
		consumePartnerRate(`credential-check:${partnerId}`, limit),
});
