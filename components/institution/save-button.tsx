"use client";

import { Star } from "lucide-react";
import posthog from "posthog-js";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
	toggleSaved,
	useIsInstitutionSaved,
} from "@/hooks/use-saved-institutions";
import type { SavedInstitutionInput } from "@/lib/features/saved-institutions/store";
import { cn } from "@/lib/utils";

type Props = {
	institution: SavedInstitutionInput;
	/** Show the Simpan/Disimpan text next to the star. */
	showLabel?: boolean;
	className?: string;
};

export function SaveInstitutionButton({
	institution,
	showLabel = false,
	className,
}: Props) {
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

	return (
		<Button
			type="button"
			variant="ghost"
			size={showLabel ? "sm" : "icon"}
			onClick={handleClick}
			aria-pressed={isSaved}
			aria-label={isSaved ? "Buang daripada simpanan" : "Simpan institusi"}
			title={isSaved ? "Buang daripada simpanan" : "Simpan institusi"}
			className={cn(
				"shrink-0 text-muted-foreground",
				showLabel && "gap-1.5 text-xs",
				className,
			)}
		>
			<Star
				className={cn("size-4", isSaved && "fill-current text-primary")}
				aria-hidden
			/>
			{showLabel && <span>{isSaved ? "Disimpan" : "Simpan"}</span>}
		</Button>
	);
}
