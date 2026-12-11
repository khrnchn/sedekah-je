import type { ReactNode } from "react";

export function TableEmptyState({
	title,
	description,
	action,
}: {
	title: string;
	description?: string;
	action?: ReactNode;
}) {
	return (
		<div className="rounded-xl border border-dashed border-border px-4 py-8 text-center sm:p-10">
			<div role="status">
				<p className="text-sm font-medium text-foreground">{title}</p>
				{description && (
					<p className="mt-1 text-sm text-muted-foreground">{description}</p>
				)}
			</div>
			{action && <div className="mt-4">{action}</div>}
		</div>
	);
}
