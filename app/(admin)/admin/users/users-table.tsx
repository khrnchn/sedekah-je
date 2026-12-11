"use client";

import type { Updater } from "@tanstack/react-table";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
	useTransition,
} from "react";
import {
	normalizeUserListParams,
	type UserListParams,
	type UserRoleFilter,
	type UserSort,
	userListSearchParams,
} from "@/app/(admin)/admin/users/_lib/list-params";
import { createColumns, type User } from "@/app/(admin)/admin/users/columns";
import { ReusableDataTable } from "@/components/reusable-data-table";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";

type UsersData = {
	users: User[];
	total: number;
	limit: number;
	offset: number;
};

export function UsersTable({ data }: { data: UsersData }) {
	const router = useRouter();
	const pathname = usePathname();
	const searchParams = useSearchParams();
	const [isPending, startTransition] = useTransition();

	const listParams = useMemo(
		() =>
			normalizeUserListParams({
				q: searchParams.get("q") ?? undefined,
				role: searchParams.get("role") ?? undefined,
				sort: searchParams.get("sort") ?? undefined,
				page: searchParams.get("page") ?? undefined,
				limit: searchParams.get("limit") ?? undefined,
			}),
		[searchParams],
	);
	const q = listParams.q;
	const [draft, setDraft] = useState(q);
	const debounceRef = useRef<NodeJS.Timeout | null>(null);
	const listParamsRef = useRef(listParams);
	useEffect(() => {
		listParamsRef.current = listParams;
	}, [listParams]);

	useEffect(() => {
		setDraft(q);
	}, [q]);

	useEffect(() => {
		return () => {
			if (debounceRef.current) clearTimeout(debounceRef.current);
		};
	}, []);

	const updateList = useCallback(
		(next: UserListParams) => {
			const query = userListSearchParams(next).toString();
			startTransition(() => {
				router.push(query ? `${pathname}?${query}` : pathname, {
					scroll: false,
				});
			});
		},
		[router, pathname],
	);

	const clearPendingSearch = useCallback(() => {
		if (debounceRef.current) {
			clearTimeout(debounceRef.current);
			debounceRef.current = null;
		}
	}, []);

	const handleSearchChange = useCallback(
		(value: string) => {
			setDraft(value);
			clearPendingSearch();
			debounceRef.current = setTimeout(() => {
				debounceRef.current = null;
				updateList({
					...listParamsRef.current,
					q: value.trim(),
					page: 1,
				});
			}, 300);
		},
		[clearPendingSearch, updateList],
	);

	const handleRoleChange = useCallback(
		(value: UserRoleFilter) => {
			clearPendingSearch();
			updateList({
				...listParamsRef.current,
				q: draft.trim(),
				role: value,
				page: 1,
			});
		},
		[clearPendingSearch, draft, updateList],
	);

	const handleSortChange = useCallback(
		(value: UserSort) => {
			clearPendingSearch();
			updateList({
				...listParamsRef.current,
				q: draft.trim(),
				sort: value,
				page: 1,
			});
		},
		[clearPendingSearch, draft, updateList],
	);

	const handlePaginationChange = useCallback(
		(updater: Updater<{ pageIndex: number; pageSize: number }>) => {
			clearPendingSearch();
			const current = {
				pageIndex: listParamsRef.current.page - 1,
				pageSize: listParamsRef.current.limit,
			};
			const next = typeof updater === "function" ? updater(current) : updater;
			const pageSizeChanged = next.pageSize !== current.pageSize;
			const trimmedDraft = draft.trim();
			const searchChanged = trimmedDraft !== listParamsRef.current.q;
			updateList({
				...listParamsRef.current,
				q: trimmedDraft,
				page: pageSizeChanged || searchChanged ? 1 : next.pageIndex + 1,
				limit: next.pageSize,
			});
		},
		[clearPendingSearch, draft, updateList],
	);

	const clearFilters = useCallback(() => {
		clearPendingSearch();
		setDraft("");
		updateList({
			...listParamsRef.current,
			q: "",
			role: "all",
			page: 1,
		});
	}, [clearPendingSearch, updateList]);

	const pagination = useMemo(
		() => ({
			pageIndex: listParams.page - 1,
			pageSize: listParams.limit,
		}),
		[listParams.page, listParams.limit],
	);

	const columns = useMemo(() => createColumns(listParams), [listParams]);
	const pageCount = Math.ceil(data.total / pagination.pageSize);

	const filterControls = (
		<>
			<Select
				value={listParams.role}
				onValueChange={(value: UserRoleFilter) => handleRoleChange(value)}
			>
				<SelectTrigger className="h-8 w-[140px]" aria-label="Filter by role">
					<SelectValue placeholder="All roles" />
				</SelectTrigger>
				<SelectContent>
					<SelectItem value="all">All roles</SelectItem>
					<SelectItem value="user">User</SelectItem>
					<SelectItem value="admin">Admin</SelectItem>
				</SelectContent>
			</Select>

			<Select
				value={listParams.sort}
				onValueChange={(value: UserSort) => handleSortChange(value)}
			>
				<SelectTrigger className="h-8 w-[180px]" aria-label="Sort users">
					<SelectValue placeholder="Newest joined" />
				</SelectTrigger>
				<SelectContent>
					<SelectItem value="newest">Newest joined</SelectItem>
					<SelectItem value="oldest">Oldest joined</SelectItem>
					<SelectItem value="contributions">Most contributions</SelectItem>
				</SelectContent>
			</Select>
		</>
	);

	return (
		<div
			className={
				isPending ? "pointer-events-none opacity-50 transition-opacity" : ""
			}
		>
			<ReusableDataTable
				columns={columns}
				data={data.users}
				searchKey="user"
				searchPlaceholder="Search by name or email..."
				searchValue={draft}
				onSearchChange={handleSearchChange}
				emptyStateMessage="No users yet."
				noMatchesMessage="No users match your filters."
				hasActiveFilters={listParams.role !== "all"}
				onClearFilters={clearFilters}
				pageCount={pageCount}
				pagination={pagination}
				onPaginationChange={handlePaginationChange}
				leftToolbarContent={filterControls}
			/>
		</div>
	);
}
