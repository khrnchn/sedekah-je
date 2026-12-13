"use client";

import { ChevronLeft, Grid2X2, List, Map as MapIcon } from "lucide-react";
import Link from "next/link";
import type { QuestLeaderboardEntry, QuestStats } from "@/app/quest/_lib/types";
import type { QuestView } from "@/app/quest/_lib/url-state";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import QuestLeaderboard from "./quest-leaderboard";

const VIEWS = [
	{ value: "map", label: "Map", icon: MapIcon },
	{ value: "board", label: "Board", icon: List },
	{ value: "grid", label: "Grid", icon: Grid2X2 },
] as const;

type QuestHeaderProps = {
	districtName: string;
	stats: QuestStats;
	leaderboard: QuestLeaderboardEntry[];
	view: QuestView;
	onViewChange: (view: QuestView) => void;
};

export default function QuestHeader({
	districtName,
	stats,
	leaderboard,
	view,
	onViewChange,
}: QuestHeaderProps) {
	const pct = stats.total > 0 ? (stats.hasQr / stats.total) * 100 : 0;

	return (
		<header className="quest-header shrink-0">
			<div className="flex min-h-16 items-center gap-1 px-4 py-2 sm:gap-3 sm:px-6 lg:px-8">
				<Link
					href="/quest"
					aria-label="All districts"
					title="All districts"
					className="quest-back"
				>
					<ChevronLeft size={20} aria-hidden />
				</Link>
				<div className="flex min-w-0 flex-1 flex-col gap-1 md:flex-row md:items-center md:justify-between md:gap-6">
					<div>
						<h1 className="text-base font-extrabold leading-tight tracking-tight sm:text-lg">
							{districtName}
						</h1>
						<p className="hidden text-xs text-muted-foreground md:block">
							Mosque Quest, Selangor
						</p>
					</div>
					<div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground md:mr-3 md:w-36 md:flex-col md:items-stretch md:gap-1.5">
						<p className="whitespace-nowrap">
							<strong className="font-semibold text-foreground">
								{stats.hasQr}
							</strong>{" "}
							/ {stats.total} <span className="max-[374px]:hidden">have </span>
							QR
						</p>
						<div
							role="progressbar"
							aria-label="Mosques with QR"
							aria-valuemin={0}
							aria-valuemax={stats.total}
							aria-valuenow={stats.hasQr}
							className="quest-progress w-full min-w-6 max-w-16 md:max-w-none"
						>
							<div style={{ width: `${pct}%` }} />
						</div>
					</div>
				</div>
				<QuestLeaderboard leaderboard={leaderboard} scope={districtName} />
				<Select
					value={view}
					onValueChange={(value) => onViewChange(value as QuestView)}
				>
					<SelectTrigger
						aria-label="Quest view"
						className="h-11 w-20 shrink-0 gap-1 px-2 font-medium shadow-none min-[375px]:w-28 sm:px-3 max-[374px]:[&>span_svg]:hidden"
					>
						<SelectValue />
					</SelectTrigger>
					<SelectContent align="end" className="min-w-40">
						{VIEWS.map(({ value, label, icon: Icon }) => (
							<SelectItem
								key={value}
								value={value}
								className="min-h-11 cursor-pointer data-[state=checked]:text-primary"
							>
								<span className="flex items-center gap-2">
									<Icon className="size-4" aria-hidden />
									{label}
								</span>
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			</div>
		</header>
	);
}
