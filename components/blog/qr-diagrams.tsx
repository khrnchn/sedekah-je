/** Plain-text fallbacks are also editable in the blog editor's code blocks. */
export function QrField({ value }: { value: string }) {
	const parts = [
		[value.slice(0, 2), "Field 52", "Merchant category"],
		[value.slice(2, 4), "Length", "Four digits"],
		[value.slice(4), "Value", "P2P code"],
	];
	return (
		<figure className="my-2 rounded-xl border border-border bg-card px-2 py-6 sm:px-6">
			<figcaption className="mb-5 text-center text-sm font-semibold">
				How to read <code className="tracking-wider">{value}</code>
			</figcaption>
			<div className="grid grid-cols-3 text-center">
				{parts.map(([digits, title, label], i) => (
					<div key={title}>
						<div className="relative mx-auto w-fit px-3 py-1">
							<svg
								aria-hidden="true"
								viewBox="0 0 100 50"
								preserveAspectRatio="none"
								className="absolute inset-0 size-full text-primary"
								fill={i === 2 ? "currentColor" : "none"}
								fillOpacity=".12"
								stroke="currentColor"
								strokeWidth="1.7"
								strokeLinecap="round"
							>
								<path
									vectorEffect="non-scaling-stroke"
									d="M5 5 Q42 1 97 4 L95 46 Q51 44 4 48 L5 3 M2 7 Q40 3 92 2"
								/>
							</svg>
							<code className="text-2xl font-bold tracking-wider sm:text-3xl">
								{digits}
							</code>
						</div>
						<svg
							aria-hidden="true"
							viewBox="0 0 40 36"
							className="mx-auto my-1 h-8 text-primary"
							fill="none"
							stroke="currentColor"
							strokeWidth="1.8"
							strokeLinecap="round"
							style={{ transform: "rotate(" + (i - 1) * 12 + "deg)" }}
						>
							<path d="M20 33 Q25 17 19 3 M13 13 L19 3 L28 11" />
						</svg>
						<div className="text-sm font-semibold">{title}</div>
						<div className="mt-1 text-xs leading-5 text-muted-foreground sm:text-sm">
							{label}
						</div>
					</div>
				))}
			</div>
		</figure>
	);
}

export function QrComparison({ data }: { data: string }) {
	const rows = data
		.split("\n")
		.map((line) => /^Version (\d{2}): (\d+)\/(\d+)$/.exec(line));
	if (
		!rows.length ||
		rows.some((m) => !m || !Number(m[3]) || Number(m[2]) > Number(m[3]))
	)
		return <pre className="overflow-auto">{data}</pre>;
	return (
		<figure className="my-2 space-y-5 rounded-xl border border-border bg-card p-5 sm:p-7">
			<figcaption className="text-sm font-semibold">
				Share of QR IDs with MCC 0000
			</figcaption>
			{rows.map((row, i) => {
				if (!row) return null;
				const [, version, count, total] = row;
				const pct = (Number(count) / Number(total)) * 100;
				return (
					<div key={version + i}>
						<div className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm">
							<span>
								Version <strong>{version}</strong>
							</span>
							<span className="tabular-nums">
								{count} of {total}{" "}
								<strong className="ml-2 text-lg">{pct.toFixed(1)}%</strong>
							</span>
						</div>
						<svg
							aria-hidden="true"
							viewBox="0 0 300 22"
							preserveAspectRatio="none"
							className="mt-1 h-6 w-full text-primary"
						>
							<path
								fill="currentColor"
								opacity=".12"
								d="M1 2 L299 1 L298 21 L1 20 Z"
							/>
							<svg
								width={pct + "%"}
								height="22"
								viewBox="0 0 300 22"
								preserveAspectRatio="none"
							>
								<path
									fill="currentColor"
									d="M1 3 Q130 0 299 2 L297 19 Q132 21 2 19 Z"
								/>
								<path
									stroke="currentColor"
									strokeWidth="1.3"
									fill="none"
									d="M3 1 L298 3 L299 21 L1 18 Z"
								/>
							</svg>
						</svg>
					</div>
				);
			})}
		</figure>
	);
}
