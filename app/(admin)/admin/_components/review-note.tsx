"use client";

import { ChevronDownIcon, StickyNoteIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";

export function ReviewNote({
	name,
	notes,
	title,
}: {
	name: string;
	notes: string | null;
	title: string;
}) {
	const note = notes?.trim();
	if (!note) return null;

	return (
		<Popover>
			<PopoverTrigger asChild>
				<Button
					type="button"
					variant="ghost"
					size="sm"
					className="-ml-2 mt-1 flex w-fit max-w-full justify-start gap-2 px-2 text-left text-xs font-normal text-muted-foreground"
					aria-label={`Baca ${title.toLowerCase()} untuk ${name}`}
				>
					<StickyNoteIcon aria-hidden="true" className="size-4 shrink-0" />
					<span className="truncate">{note}</span>
					<ChevronDownIcon aria-hidden="true" className="size-3 shrink-0" />
				</Button>
			</PopoverTrigger>
			<PopoverContent
				align="start"
				collisionPadding={12}
				className="max-h-[min(24rem,var(--radix-popover-content-available-height))] w-96 max-w-[var(--radix-popover-content-available-width)] overflow-y-auto overscroll-contain focus-visible:ring-2 focus-visible:ring-ring"
				aria-label={`${title} untuk ${name}`}
			>
				<p className="font-medium">{title}</p>
				<p className="mt-1 text-xs text-muted-foreground [overflow-wrap:anywhere]">
					{name}
				</p>
				<p className="mt-3 whitespace-pre-wrap rounded-md bg-muted/40 p-3 text-sm leading-relaxed [overflow-wrap:anywhere]">
					{note}
				</p>
			</PopoverContent>
		</Popover>
	);
}
