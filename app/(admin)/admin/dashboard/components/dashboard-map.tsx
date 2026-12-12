import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getInstitutionCategoryLabel } from "@/lib/institution-categories";

interface DashboardMapProps {
	institutions: Array<{
		id: number;
		name: string;
		category: string;
		state: string;
		city: string;
		coords: [number, number] | null;
	}>;
	stateData: Array<{
		state: string;
		count: number;
	}>;
}

export function DashboardMap({ institutions, stateData }: DashboardMapProps) {
	return (
		<Card>
			<CardHeader>
				<CardTitle className="text-lg">Location coverage</CardTitle>
			</CardHeader>
			<CardContent>
				<div className="space-y-4">
					{/* Summary Stats */}
					<div className="grid grid-cols-3 gap-2">
						<div className="text-center">
							<div className="font-semibold tabular-nums sm:text-lg">
								{institutions.length}
							</div>
							<div className="text-xs text-muted-foreground">
								With coordinates
							</div>
						</div>
						<div className="text-center">
							<div className="font-semibold tabular-nums sm:text-lg">
								{stateData.filter((s) => s.count > 0).length}
							</div>
							<div className="text-xs text-muted-foreground">
								States and territories
							</div>
						</div>
						<div className="text-center">
							<div className="font-semibold tabular-nums sm:text-lg">
								{stateData.reduce((sum, s) => sum + s.count, 0)}
							</div>
							<div className="text-xs text-muted-foreground">
								Approved institutions
							</div>
						</div>
					</div>

					{institutions.length > 0 && (
						<ul className="space-y-2">
							{institutions.slice(0, 5).map((institution) => (
								<li
									key={institution.id}
									className="flex items-start justify-between gap-2 rounded-lg bg-muted/50 p-2 text-sm"
								>
									<div className="min-w-0">
										<div className="break-words font-medium">
											{institution.name}
										</div>
										<div className="text-xs text-muted-foreground">
											{institution.city}, {institution.state}
										</div>
									</div>
									<Badge variant="outline" className="shrink-0 text-xs">
										{getInstitutionCategoryLabel(institution.category)}
									</Badge>
								</li>
							))}
						</ul>
					)}
				</div>
			</CardContent>
		</Card>
	);
}
