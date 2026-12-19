const dateFormat = new Intl.DateTimeFormat("ms-MY", {
	dateStyle: "long",
	timeZone: "Asia/Kuala_Lumpur",
});

export function PostMeta({
	publishedAt,
	authorName,
}: {
	publishedAt: Date | string | null;
	authorName: string | null;
}) {
	const date = publishedAt ? new Date(publishedAt) : null;
	if (!date && !authorName) return null;
	return (
		<p className="flex flex-wrap items-baseline gap-x-2 text-sm text-muted-foreground">
			{authorName && <span>{authorName}</span>}
			{authorName && date && <span aria-hidden="true">·</span>}
			{date && (
				<time dateTime={date.toISOString()}>{dateFormat.format(date)}</time>
			)}
		</p>
	);
}
