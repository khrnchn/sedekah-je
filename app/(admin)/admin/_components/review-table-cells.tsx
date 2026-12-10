import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/date-utils";

export function RecordIdCell({ id }: { id: number }) {
	return <div className="font-mono text-sm">{id}</div>;
}

export function InstitutionCategoryBadge({ category }: { category: string }) {
	return (
		<Badge variant="secondary" className="capitalize">
			{category}
		</Badge>
	);
}

export function ReviewDateCell({ date }: { date: Date | null }) {
	return <div>{formatDateTime(date)}</div>;
}
