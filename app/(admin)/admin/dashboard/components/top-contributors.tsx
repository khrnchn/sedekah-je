import { User } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";

interface TopContributorsProps {
	data: Array<{
		contributorName: string | null;
		contributorEmail: string | null;
		submissionCount: number;
	}>;
}

export function TopContributors({ data: contributors }: TopContributorsProps) {
	return (
		<Card>
			<CardHeader>
				<CardTitle className="text-lg">Top contributors</CardTitle>
				<CardDescription>Ranked by approved submissions</CardDescription>
			</CardHeader>
			<CardContent>
				<div className="space-y-4">
					{contributors.length === 0 ? (
						<div className="py-8 text-center text-muted-foreground">
							<User className="mx-auto mb-4 h-12 w-12 opacity-50" />
							<p>No contributors yet</p>
						</div>
					) : (
						contributors.map((contributor, index) => (
							<div
								key={contributor.contributorEmail}
								className="flex items-center gap-3"
							>
								<div className="flex items-center gap-2">
									<Badge
										variant={index === 0 ? "default" : "secondary"}
										className="text-xs"
									>
										#{index + 1}
									</Badge>
									<Avatar className="h-8 w-8">
										<AvatarFallback className="text-xs">
											{contributor.contributorName
												?.split(" ")
												.map((n) => n[0])
												.join("")
												.toUpperCase()
												.slice(0, 2) || "??"}
										</AvatarFallback>
									</Avatar>
								</div>
								<div className="min-w-0 flex-1">
									<div className="truncate font-medium">
										{contributor.contributorName || "Anonymous"}
									</div>
									<div className="truncate text-xs text-muted-foreground">
										{contributor.contributorEmail}
									</div>
								</div>
								<div className="flex items-center gap-1">
									<span className="font-bold">
										{contributor.submissionCount}
									</span>
									<span className="text-xs text-muted-foreground">
										{contributor.submissionCount === 1
											? "submission"
											: "submissions"}
									</span>
								</div>
							</div>
						))
					)}
				</div>
			</CardContent>
		</Card>
	);
}
