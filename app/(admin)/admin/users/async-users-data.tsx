import { queryUsers } from "@/app/(admin)/admin/users/_lib/queries";
import { UsersTable } from "@/app/(admin)/admin/users/users-table";
import { requireAdminSession } from "@/lib/auth-helpers";

// Async component that fetches data and streams it in
export default async function AsyncUsersData({
	searchParams,
}: {
	searchParams: { [key: string]: string | string[] | undefined };
}) {
	await requireAdminSession();
	const usersData = await queryUsers(searchParams);
	return <UsersTable data={usersData} />;
}
