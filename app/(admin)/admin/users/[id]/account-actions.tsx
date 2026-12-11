"use client";

import { MoreHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
	removeAdminRole,
	resetUserOnboardingTour,
	setUserRole,
} from "../_lib/actions";

type ActionKey = "make-admin" | "remove-admin" | "reset-tour";

const ACTION_CONFIG: Record<
	ActionKey,
	{ label: string; title: string; description: string; success: string }
> = {
	"make-admin": {
		label: "Make admin",
		title: "Make this user an admin?",
		description:
			"Admins can review institutions and manage other accounts. This takes effect immediately.",
		success: "Admin access granted.",
	},
	"remove-admin": {
		label: "Remove admin",
		title: "Remove admin access?",
		description:
			"This account will lose access to the admin area. The last admin cannot be removed.",
		success: "Admin access removed.",
	},
	"reset-tour": {
		label: "Reset onboarding tour",
		title: "Reset the onboarding tour?",
		description:
			"The account will start the onboarding tour again the next time it visits a tour route.",
		success: "Onboarding tour reset.",
	},
};

export default function AccountActions({
	userId,
	displayName,
	isAdmin,
}: {
	userId: string;
	displayName: string;
	isAdmin: boolean;
}) {
	const router = useRouter();
	const triggerRef = useRef<HTMLButtonElement>(null);
	const [action, setAction] = useState<ActionKey | null>(null);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [, startTransition] = useTransition();

	const config = action ? ACTION_CONFIG[action] : null;

	async function confirmAction() {
		if (!action || !config) return;
		setIsSubmitting(true);

		const result =
			action === "make-admin"
				? await setUserRole(userId, "admin")
				: action === "remove-admin"
					? await removeAdminRole(userId)
					: await resetUserOnboardingTour(userId);

		setIsSubmitting(false);
		if (result.success) {
			toast.success(config.success);
			setAction(null);
			startTransition(() => router.refresh());
		} else {
			toast.error(result.error);
		}
	}

	return (
		<>
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button
						ref={triggerRef}
						variant="outline"
						size="sm"
						className="shrink-0"
					>
						<MoreHorizontal className="mr-2 h-4 w-4" />
						Account actions
						<span className="sr-only"> for {displayName}</span>
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent align="end">
					<DropdownMenuLabel>Account actions</DropdownMenuLabel>
					<DropdownMenuSeparator />
					<DropdownMenuItem
						onClick={() => setAction("make-admin")}
						disabled={isAdmin}
					>
						{ACTION_CONFIG["make-admin"].label}
					</DropdownMenuItem>
					<DropdownMenuItem
						onClick={() => setAction("remove-admin")}
						disabled={!isAdmin}
					>
						{ACTION_CONFIG["remove-admin"].label}
					</DropdownMenuItem>
					<DropdownMenuSeparator />
					<DropdownMenuItem onClick={() => setAction("reset-tour")}>
						{ACTION_CONFIG["reset-tour"].label}
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>

			<Dialog
				open={action !== null}
				onOpenChange={(open) => {
					if (!open) setAction(null);
				}}
			>
				<DialogContent
					onCloseAutoFocus={(event) => {
						event.preventDefault();
						triggerRef.current?.focus();
					}}
				>
					<DialogHeader>
						<DialogTitle>{config?.title}</DialogTitle>
						<DialogDescription>{config?.description}</DialogDescription>
					</DialogHeader>
					<DialogFooter>
						<Button
							variant="outline"
							onClick={() => setAction(null)}
							disabled={isSubmitting}
						>
							Cancel
						</Button>
						<Button onClick={confirmAction} disabled={isSubmitting}>
							{isSubmitting ? "Saving..." : "Confirm"}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</>
	);
}
