"use client";

import { Star, StarOff } from "lucide-react";
import posthog from "posthog-js";
import { useRef } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogTrigger,
	DialogContent,
	DialogHeader,
	DialogTitle,
	DialogDescription,
	DialogFooter,
	DialogClose,
} from "@/components/ui/dialog";
import {
	toggleSaved,
	useIsInstitutionSaved,
} from "@/hooks/use-saved-institutions";
import type { SavedInstitutionInput } from "@/lib/features/saved-institutions/store";
import { capitalizeWords, cn } from "@/lib/utils";

type Props = {
	institution: SavedInstitutionInput;
	/** The saved list loses its trigger after confirmation. Restore focus to a remaining link. */
	onRemovedFocus?: () => void;
	className?: string;
};

export function SaveInstitutionButton({
	institution,
	onRemovedFocus,
	className,
}: Props) {
	const triggerRef = useRef<HTMLButtonElement>(null);
	const isSaved = useIsInstitutionSaved(institution.slug);

	const handleClick = () => {
		toggleSaved(institution);
		posthog.capture(isSaved ? "institution_unsaved" : "institution_saved", {
			institution_slug: institution.slug,
			category: institution.category,
		});
		toast.success(
			isSaved
				? "Dibuang daripada senarai simpanan."
				: "Disimpan ke senarai anda.",
		);
	};

	if (onRemovedFocus && isSaved) {
		const name = capitalizeWords(institution.name);
		return (
			<Dialog>
				<DialogTrigger asChild>
					<Button
						ref={triggerRef}
						type="button"
						variant="ghost"
						aria-label={`Buang daripada simpanan: ${name}`}
						className={cn("h-11 gap-2 px-2 text-muted-foreground", className)}
					>
						<StarOff className="size-4" aria-hidden /> Buang daripada simpanan
					</Button>
				</DialogTrigger>
				<DialogContent
					onCloseAutoFocus={(event) => {
						if (!triggerRef.current?.isConnected) {
							event.preventDefault();
							onRemovedFocus();
						}
					}}
					className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-xl p-5"
				>
					<DialogHeader className="text-left">
						<DialogTitle className="pr-6 leading-snug">
							Buang daripada simpanan?
						</DialogTitle>
						<DialogDescription className="text-base [overflow-wrap:anywhere]">
							<strong className="text-foreground">{name}</strong> akan
							dikeluarkan daripada senarai simpanan pada peranti ini.
						</DialogDescription>
					</DialogHeader>
					<DialogFooter className="grid grid-cols-2 gap-3 sm:gap-3 sm:space-x-0">
						<DialogClose asChild>
							<Button
								type="button"
								className="h-12 text-base"
								variant="outline"
							>
								Batal
							</Button>
						</DialogClose>
						<DialogClose asChild>
							<Button
								type="button"
								className="h-12 text-base"
								variant="destructive"
								onClick={handleClick}
							>
								Buang
							</Button>
						</DialogClose>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		);
	}
	return (
		<Button
			type="button"
			variant="ghost"
			size="icon"
			onClick={handleClick}
			aria-pressed={isSaved}
			aria-label={isSaved ? "Buang daripada simpanan" : "Simpan institusi"}
			title={isSaved ? "Buang daripada simpanan" : "Simpan institusi"}
			className={cn(
				"shrink-0 text-muted-foreground",

				className,
			)}
		>
			<Star
				className={cn("size-4", isSaved && "fill-current text-primary")}
				aria-hidden
			/>
		</Button>
	);
}
