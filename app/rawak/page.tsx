import type { Metadata } from "next";
import { RawakClient } from "@/app/rawak/rawak-client";
import { getInstitutions } from "@/lib/queries/institutions";

export const metadata: Metadata = { alternates: { canonical: "/rawak" } };

export default async function RawakPage() {
	const institutions = await getInstitutions();
	return <RawakClient initialInstitutions={institutions} />;
}
