"use client";

import { X } from "lucide-react";
import type { ReactElement, ReactNode } from "react";
import {
	Dialog,
	DialogTrigger,
	DialogContent,
	DialogTitle,
} from "@/components/ui/dialog";
import {
	Drawer,
	DrawerTrigger,
	DrawerContent,
	DrawerTitle,
	DrawerClose,
} from "@/components/ui/drawer";
import { useIsMobile } from "@/hooks/use-mobile";

export function ActionPanel({
	title,
	trigger,
	children,
}: {
	title: string;
	trigger: ReactElement;
	children: ReactNode;
}) {
	const mobile = useIsMobile();
	if (mobile)
		return (
			<Drawer>
				<DrawerTrigger asChild>{trigger}</DrawerTrigger>
				<DrawerContent aria-describedby={undefined} className="max-h-[95dvh]">
					<div className="flex items-center justify-between px-4 py-1">
						<DrawerTitle>{title}</DrawerTitle>
						<DrawerClose
							aria-label="Tutup"
							className="grid size-10 place-items-center rounded-md"
						>
							<X className="size-5" />
						</DrawerClose>
					</div>
					<div className="overflow-y-auto overscroll-contain px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
						{children}
					</div>
				</DrawerContent>
			</Drawer>
		);
	return (
		<Dialog>
			<DialogTrigger asChild>{trigger}</DialogTrigger>
			<DialogContent
				aria-describedby={undefined}
				className="max-h-[90dvh] max-w-md overflow-y-auto p-5"
			>
				<DialogTitle className="pr-8">{title}</DialogTitle>
				{children}
			</DialogContent>
		</Dialog>
	);
}
