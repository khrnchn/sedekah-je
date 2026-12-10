import { notFound } from "next/navigation";
import { AdminLayout } from "@/components/layout/admin-layout";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { submissionVersion } from "@/lib/features/institution-review/submission-version";
import { getRejectedInstitutionById } from "../../_lib/queries";
import ClientSection from "./client-section";

interface Props {
	params: Promise<{ id: string }>;
}

export default async function RejectedInstitutionDetailPage(props: Props) {
	const params = await props.params;
	const idNum = Number(params.id);
	if (Number.isNaN(idNum)) {
		notFound();
	}

	const [institution] = await getRejectedInstitutionById(idNum);
	if (!institution) {
		notFound();
	}

	return (
		<SidebarProvider>
			<AppSidebar variant="inset" />
			<SidebarInset>
				<AdminLayout
					title={institution.name}
					description="View and edit rejected institution"
					breadcrumbs={[
						{ label: "Dashboard", href: "/admin/dashboard" },
						{ label: "Institutions", href: "/admin/institutions" },
						{ label: "Rejected", href: "/admin/institutions/rejected" },
						{ label: `#${institution.id}` },
					]}
				>
					<ClientSection
						institution={institution}
						version={submissionVersion(institution)}
					/>
				</AdminLayout>
			</SidebarInset>
		</SidebarProvider>
	);
}
