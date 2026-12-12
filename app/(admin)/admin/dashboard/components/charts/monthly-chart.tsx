"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
	type ChartConfig,
	ChartContainer,
	ChartTooltip,
	ChartTooltipContent,
} from "@/components/ui/chart";

interface MonthlyData {
	month: string;
	total: number;
	approved: number;
	pending: number;
	rejected: number;
}

const chartConfig = {
	approved: { label: "Approved", color: "oklch(var(--chart-1))" },
	pending: { label: "Pending", color: "oklch(var(--chart-3))" },
	rejected: { label: "Rejected", color: "oklch(var(--chart-4))" },
} satisfies ChartConfig;

const monthFormat = new Intl.DateTimeFormat("en-MY", {
	month: "short",
	year: "2-digit",
	timeZone: "UTC",
});
const tooltipMonthFormat = new Intl.DateTimeFormat("en-MY", {
	month: "long",
	year: "numeric",
	timeZone: "UTC",
});

function fillMissingMonths(data: MonthlyData[]) {
	const byMonth = new Map(data.map((row) => [row.month, row]));
	const months = [...byMonth.keys()].sort();
	const first = months[0];
	const last = months.at(-1);
	if (!first || !last) return [];

	const rows: MonthlyData[] = [];
	const date = new Date(`${first}-01T00:00:00Z`);
	for (let month = first; month <= last;) {
		rows.push(
			byMonth.get(month) ?? {
				month,
				total: 0,
				approved: 0,
				pending: 0,
				rejected: 0,
			},
		);
		date.setUTCMonth(date.getUTCMonth() + 1);
		month = date.toISOString().slice(0, 7);
	}
	return rows;
}

export function MonthlyChart({ data }: { data: MonthlyData[] }) {
	if (!data.length) {
		return <p className="text-sm text-muted-foreground">No submissions yet.</p>;
	}

	const rows = fillMissingMonths(data);
	const totals = new Map(rows.map(({ month, total }) => [month, total]));

	return (
		<>
			<ul className="mb-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
				{Object.entries(chartConfig).map(([key, item]) => (
					<li key={key} className="flex items-center gap-1.5">
						<span
							aria-hidden="true"
							className="size-2.5 rounded-sm"
							style={{ backgroundColor: item.color }}
						/>
						{item.label}
					</li>
				))}
			</ul>
			<ChartContainer
				config={chartConfig}
				className="aspect-auto h-56 w-full rounded-md focus-within:ring-2 focus-within:ring-ring sm:h-64"
			>
				<BarChart
					data={rows}
					accessibilityLayer
					title="Monthly institution submissions by review status"
					margin={{ top: 6, right: 6, bottom: 0, left: 0 }}
				>
					<CartesianGrid vertical={false} />
					<XAxis
						dataKey="month"
						axisLine={false}
						tickLine={false}
						tickMargin={8}
						minTickGap={18}
						interval="preserveStartEnd"
						tickFormatter={(month: string) =>
							monthFormat.format(new Date(`${month}-01T00:00:00Z`))
						}
					/>
					<YAxis
						allowDecimals={false}
						axisLine={false}
						tickLine={false}
						tickMargin={6}
						width="auto"
					/>
					<ChartTooltip
						isAnimationActive={false}
						content={
							<ChartTooltipContent
								aria-live="polite"
								labelFormatter={(month) => {
									if (typeof month !== "string") return month;
									const date = tooltipMonthFormat.format(
										new Date(`${month}-01T00:00:00Z`),
									);
									return `${date} · ${totals.get(month)?.toLocaleString("en-MY")} total`;
								}}
							/>
						}
					/>
					{Object.entries(chartConfig).map(([key, item]) => (
						<Bar
							key={key}
							dataKey={key}
							name={item.label}
							stackId="submissions"
							fill={`var(--color-${key})`}
							maxBarSize={44}
							isAnimationActive={false}
						/>
					))}
				</BarChart>
			</ChartContainer>
		</>
	);
}
