import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbList,
	BreadcrumbPage,
	BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { cn } from "@/lib/utils";

type Props = {
	title: string;
	description?: ReactNode;
	/**
	 * Ancestors for the breadcrumb. Only nested pages pass this; top-level
	 * pages are reachable from the header nav and show the title alone.
	 */
	parents?: { label: string; href: string }[];
	/** Hide the visible h1 when the page renders its own (e.g. inside a QR panel). */
	showTitle?: boolean;
	actions?: ReactNode;
	className?: string;
};

const PageHeader = ({
	title,
	description,
	parents,
	showTitle = true,
	actions,
	className,
}: Props) => {
	return (
		<div className={cn("flex flex-col gap-3", className)}>
			{parents && parents.length > 0 && (
				<Breadcrumb>
					<BreadcrumbList>
						{parents.map((parent) => (
							<Fragment key={parent.href}>
								<BreadcrumbItem>
									<BreadcrumbLink asChild>
										<Link href={parent.href}>{parent.label}</Link>
									</BreadcrumbLink>
								</BreadcrumbItem>
								<BreadcrumbSeparator />
							</Fragment>
						))}
						<BreadcrumbItem>
							<BreadcrumbPage className="line-clamp-1">{title}</BreadcrumbPage>
						</BreadcrumbItem>
					</BreadcrumbList>
				</Breadcrumb>
			)}

			{(showTitle || actions) && (
				<div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
					{showTitle && (
						<div className="min-w-0 space-y-1.5">
							<h1 className="text-balance text-[26px] font-extrabold leading-[1.1] tracking-[-0.035em] text-foreground sm:text-4xl">
								{title}
							</h1>
							{description && (
								<p className="max-w-[65ch] text-sm text-muted-foreground sm:text-base">
									{description}
								</p>
							)}
						</div>
					)}
					{actions && <div className="flex shrink-0 gap-2">{actions}</div>}
				</div>
			)}
		</div>
	);
};

export default PageHeader;
