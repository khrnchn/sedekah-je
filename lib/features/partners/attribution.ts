import { sql } from "drizzle-orm";
import { institutions } from "@/db/institutions";
import { partnerApplications, partners } from "@/db/partners";
import { users } from "@/db/users";

/** Display new partner organization attribution while preserving legacy partner names. */
export function partnerAttributionNameSql() {
	return sql<string | null>`coalesce(
		(select ${partnerApplications.organization}
		 from ${partners}
		 inner join ${partnerApplications}
			 on ${partnerApplications.id} = ${partners.applicationId}
		 where ${partners.id} = ${institutions.onboardedPartnerId}
		 limit 1),
		(select ${users.name}
		 from ${users}
		 where ${users.id} = ${institutions.partnerId}
		 limit 1)
	)`;
}
