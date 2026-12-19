import { Skeleton } from "@/components/ui/skeleton";
import { InboxShell } from "./inbox-shell";
import { InboxSkeleton } from "./inbox-skeleton";
export default function Loading() {
	return (
		<InboxShell>
			<div className="space-y-4">
				<Skeleton className="h-10 w-48 max-w-full" />
				<Skeleton className="h-9 w-full max-w-lg" />
				<InboxSkeleton />
			</div>
		</InboxShell>
	);
}
