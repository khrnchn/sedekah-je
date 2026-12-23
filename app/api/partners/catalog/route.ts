import { createCatalogHandler } from "@/lib/features/partners/catalog";
import {
	authenticatePartner,
	consumePartnerRate,
} from "@/lib/features/partners/store";
import { queryPartnerCatalogInstitutions } from "@/lib/queries/institutions";

export const runtime = "nodejs";

export const GET = createCatalogHandler({
	authenticate: authenticatePartner,
	consume: (partnerId) => consumePartnerRate(`catalog:${partnerId}`, 30),
	load: queryPartnerCatalogInstitutions,
});
