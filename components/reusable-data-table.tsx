"use client";

import {
	type ColumnDef,
	type ColumnFiltersState,
	flexRender,
	getCoreRowModel,
	getFacetedRowModel,
	getFacetedUniqueValues,
	getFilteredRowModel,
	getPaginationRowModel,
	getSortedRowModel,
	type PaginationState,
	type RowSelectionState,
	type SortingState,
	type Updater,
	useReactTable,
	type VisibilityState,
} from "@tanstack/react-table";
import {
	ChevronDownIcon,
	ChevronLeftIcon,
	ChevronRightIcon,
	ChevronsLeftIcon,
	ChevronsRightIcon,
	ColumnsIcon,
	SearchIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { TableEmptyState } from "@/components/table-empty-state";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";

interface DataTableProps<TData, TValue> {
	columns: ColumnDef<TData, TValue>[];
	data: TData[];
	searchKey?: string;
	searchPlaceholder?: string;
	/** Controlled search (server-side): value and onChange. When both set, search input syncs to URL instead of column filter. */
	searchValue?: string;
	onSearchChange?: (value: string) => void;
	enableColumnVisibility?: boolean;
	enablePagination?: boolean;
	pageSize?: number;
	emptyStateMessage?: string;
	noMatchesMessage?: string;
	clearFiltersLabel?: string;
	hasActiveFilters?: boolean;
	onClearFilters?: () => void;
	enableRowSelection?: boolean;
	getRowId?: (row: TData) => string;
	selection?: {
		state: RowSelectionState;
		onChange: (updater: Updater<RowSelectionState>) => void;
	};
	onSelectionChange?: (selectedRows: TData[]) => void;
	leftToolbarContent?: React.ReactNode;
	rightToolbarContent?: React.ReactNode;
	isLoading?: boolean;
	loadingRowCount?: number;
	pageCount?: number;
	pagination?: PaginationState;
	onPaginationChange?: (updater: Updater<PaginationState>) => void;
	/** Initial sorting state. E.g. [{ id: "createdAt", desc: false }] for earliest first */
	initialSorting?: SortingState;
}

export function ReusableDataTable<TData, TValue>({
	columns,
	data,
	searchKey,
	searchPlaceholder = "Search...",
	searchValue: controlledSearchValue,
	onSearchChange,
	enableColumnVisibility = true,
	enablePagination = true,
	pageSize = 10,
	emptyStateMessage = "No results found.",
	noMatchesMessage = "No results match your filters.",
	clearFiltersLabel = "Clear filters",
	hasActiveFilters = false,
	onClearFilters,
	enableRowSelection = false,
	getRowId,
	selection,
	onSelectionChange,
	leftToolbarContent,
	rightToolbarContent,
	isLoading = false,
	loadingRowCount = 5,
	pageCount,
	pagination: controlledPagination,
	onPaginationChange,
	initialSorting = [],
}: DataTableProps<TData, TValue>) {
	const searchInput = useRef<HTMLInputElement>(null);
	const [sorting, setSorting] = useState<SortingState>(initialSorting);
	const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
	const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
	const [localSelection, setLocalSelection] = useState<RowSelectionState>({});
	const rowSelection = selection?.state ?? localSelection;

	const isServerPaginated = pageCount !== undefined;

	const [clientPagination, setClientPagination] = useState<PaginationState>({
		pageIndex: 0,
		pageSize: pageSize,
	});

	const pagination = isServerPaginated
		? controlledPagination
		: clientPagination;

	const table = useReactTable({
		data,
		columns,
		getCoreRowModel: getCoreRowModel(),
		getPaginationRowModel: getPaginationRowModel(),
		onSortingChange: setSorting,
		getSortedRowModel: getSortedRowModel(),
		onColumnFiltersChange: setColumnFilters,
		getFilteredRowModel: getFilteredRowModel(),
		onColumnVisibilityChange: setColumnVisibility,
		getFacetedRowModel: getFacetedRowModel(),
		getFacetedUniqueValues: getFacetedUniqueValues(),
		enableRowSelection,
		getRowId,
		onRowSelectionChange: selection?.onChange ?? setLocalSelection,
		manualPagination: isServerPaginated,
		pageCount,
		onPaginationChange: isServerPaginated
			? onPaginationChange
			: setClientPagination,
		state: {
			sorting,
			columnFilters,
			columnVisibility,
			rowSelection,
			pagination,
		},
	});

	// Call parent callback only when selection actually changes
	// oxlint-disable react/exhaustive-deps -- Only selection changes should notify the parent.
	useEffect(() => {
		if (!onSelectionChange) return;
		const selectedRows = table
			.getSelectedRowModel()
			.rows.map((row) => row.original);
		onSelectionChange(selectedRows as TData[]);
	}, [rowSelection]);
	// oxlint-enable react/exhaustive-deps

	const rows = table.getRowModel().rows;
	const isEmpty = !isLoading && rows.length === 0;
	const isEmptyServerPage = isEmpty && (pageCount ?? 0) > 0;
	const hasFilters =
		hasActiveFilters ||
		columnFilters.length > 0 ||
		!!controlledSearchValue?.trim();

	function clearFilters() {
		table.resetColumnFilters();
		if (onClearFilters) {
			onClearFilters();
		} else {
			onSearchChange?.("");
		}
		searchInput.current?.focus();
	}

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<div className="flex flex-wrap items-center gap-2">
					{searchKey && (
						<div className="w-[150px] lg:w-[250px]">
							<Input
								ref={searchInput}
								placeholder={searchPlaceholder}
								aria-label={searchPlaceholder}
								startIcon={SearchIcon}
								value={
									onSearchChange
										? (controlledSearchValue ?? "")
										: ((table
												.getColumn(searchKey)
												?.getFilterValue() as string) ?? "")
								}
								onChange={(event) => {
									const value = event.target.value;
									if (onSearchChange) {
										onSearchChange(value);
									} else {
										table.getColumn(searchKey)?.setFilterValue(value);
									}
								}}
								className="h-8"
							/>
						</div>
					)}
					{leftToolbarContent}
				</div>
				<div className="flex flex-wrap items-center gap-2">
					{rightToolbarContent}
					{enableColumnVisibility && (
						<DropdownMenu>
							<DropdownMenuTrigger asChild>
								<Button variant="outline" size="sm" className="ml-auto h-8">
									<ColumnsIcon className="mr-2 h-4 w-4" />
									View
									<ChevronDownIcon className="ml-2 h-4 w-4" />
								</Button>
							</DropdownMenuTrigger>
							<DropdownMenuContent align="end" className="w-[150px]">
								{table
									.getAllColumns()
									.filter((column) => column.getCanHide())
									.map((column) => {
										return (
											<DropdownMenuCheckboxItem
												key={column.id}
												className="capitalize"
												checked={column.getIsVisible()}
												onCheckedChange={(value) =>
													column.toggleVisibility(!!value)
												}
											>
												{column.id.replace(/([A-Z])/g, " $1").trim()}
											</DropdownMenuCheckboxItem>
										);
									})}
							</DropdownMenuContent>
						</DropdownMenu>
					)}
				</div>
			</div>
			{isEmpty ? (
				<TableEmptyState
					title={
						isEmptyServerPage
							? "No results on this page."
							: hasFilters
								? noMatchesMessage
								: emptyStateMessage
					}
					action={
						isEmptyServerPage ? (
							<Button
								type="button"
								variant="outline"
								size="sm"
								onClick={() => {
									table.setPageIndex(0);
									searchInput.current?.focus();
								}}
							>
								Back to first page
							</Button>
						) : hasFilters ? (
							<Button
								type="button"
								variant="outline"
								size="sm"
								onClick={clearFilters}
							>
								{clearFiltersLabel}
							</Button>
						) : null
					}
				/>
			) : (
				<div className="overflow-auto rounded-lg border">
					<Table>
						<TableHeader>
							{table.getHeaderGroups().map((headerGroup) => (
								<TableRow key={headerGroup.id}>
									{headerGroup.headers.map((header) => {
										return (
											<TableHead key={header.id} colSpan={header.colSpan}>
												{header.isPlaceholder
													? null
													: flexRender(
															header.column.columnDef.header,
															header.getContext(),
														)}
											</TableHead>
										);
									})}
								</TableRow>
							))}
						</TableHeader>
						<TableBody>
							{isLoading
								? Array.from({ length: loadingRowCount }).map((_, index) => (
										<TableRow key={`loading-${index}`}>
											{columns.map((_, colIndex) => (
												<TableCell key={`loading-cell-${colIndex}`}>
													<Skeleton className="h-4 w-full" />
												</TableCell>
											))}
										</TableRow>
									))
								: rows.map((row) => (
										<TableRow
											key={row.id}
											data-state={row.getIsSelected() && "selected"}
										>
											{row.getVisibleCells().map((cell) => (
												<TableCell key={cell.id}>
													{flexRender(
														cell.column.columnDef.cell,
														cell.getContext(),
													)}
												</TableCell>
											))}
										</TableRow>
									))}
						</TableBody>
					</Table>
				</div>
			)}
			{enablePagination && !isEmpty && (
				<div className="flex items-center justify-between px-2">
					<div className="flex-1 text-sm text-muted-foreground">
						{enableRowSelection
							? `${table.getFilteredSelectedRowModel().rows.length} of ${table.getFilteredRowModel().rows.length} row(s) selected.`
							: null}
					</div>
					<div className="flex items-center space-x-6 lg:space-x-8">
						<div className="flex items-center space-x-2">
							<p className="text-sm font-medium">Rows per page</p>
							<Select
								value={`${table.getState().pagination.pageSize}`}
								onValueChange={(value) => {
									table.setPageSize(Number(value));
								}}
							>
								<SelectTrigger className="h-8 w-[70px]">
									<SelectValue
										placeholder={table.getState().pagination.pageSize}
									/>
								</SelectTrigger>
								<SelectContent side="top">
									{[10, 20, 30, 40, 50].map((pageSize) => (
										<SelectItem key={pageSize} value={`${pageSize}`}>
											{pageSize}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>
						<div className="flex w-[100px] items-center justify-center text-sm font-medium">
							Page {table.getState().pagination.pageIndex + 1} of{" "}
							{table.getPageCount()}
						</div>
						<div className="flex items-center space-x-2">
							<Button
								variant="outline"
								className="hidden h-8 w-8 p-0 lg:flex"
								onClick={() => table.setPageIndex(0)}
								disabled={!table.getCanPreviousPage()}
							>
								<span className="sr-only">Go to first page</span>
								<ChevronsLeftIcon className="h-4 w-4" />
							</Button>
							<Button
								variant="outline"
								className="h-8 w-8 p-0"
								onClick={() => table.previousPage()}
								disabled={!table.getCanPreviousPage()}
							>
								<span className="sr-only">Go to previous page</span>
								<ChevronLeftIcon className="h-4 w-4" />
							</Button>
							<Button
								variant="outline"
								className="h-8 w-8 p-0"
								onClick={() => table.nextPage()}
								disabled={!table.getCanNextPage()}
							>
								<span className="sr-only">Go to next page</span>
								<ChevronRightIcon className="h-4 w-4" />
							</Button>
							<Button
								variant="outline"
								className="hidden h-8 w-8 p-0 lg:flex"
								onClick={() => table.setPageIndex(table.getPageCount() - 1)}
								disabled={!table.getCanNextPage()}
							>
								<span className="sr-only">Go to last page</span>
								<ChevronsRightIcon className="h-4 w-4" />
							</Button>
						</div>
					</div>
				</div>
			)}
		</div>
	);
}
