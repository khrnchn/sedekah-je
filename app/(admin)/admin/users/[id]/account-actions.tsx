"use client";

import { MoreHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import {
	removeAdminRole,
	resetUserOnboardingTour,
	setUserRole,
} from "@/app/(admin)/admin/users/_lib/actions";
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

type ActionKey = "make-admin" | "remove-admin" | "reset-tour";

type ActionResult = { success: true } | { success: false; error: string };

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

const ACTION_KEYS: readonly ActionKey[] = [
	"make-admin",
	"remove-admin",
	"reset-tour",
];

function isActionKey(value: FormDataEntryValue | null): value is ActionKey {
	return typeof value === "string" && ACTION_KEYS.includes(value as ActionKey);
}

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
	const [selectedAction, setSelectedAction] = useState<ActionKey | null>(null);
	const [, startTransition] = useTransition();

	const [, formAction, isPending] = useActionState<
		ActionResult | null,
		FormData
	>(async (_previous, formData) => {
		const nextAction = formData.get("action");
		if (!isActionKey(nextAction)) {
			return { success: false, error: "Unknown account action" };
		}

		const result =
			nextAction === "make-admin"
				? await setUserRole(userId, "admin")
				: nextAction === "remove-admin"
					? await removeAdminRole(userId)
					: await resetUserOnboardingTour(userId);

		if (result.success) {
			toast.success(ACTION_CONFIG[nextAction].success);
			setSelectedAction(null);
			startTransition(() => router.refresh());
		} else {
			toast.error(result.error);
		}
		return result;
	}, null);

	const config = selectedAction ? ACTION_CONFIG[selectedAction] : null;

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
						onClick={() => setSelectedAction("make-admin")}
						disabled={isAdmin}
					>
						{ACTION_CONFIG["make-admin"].label}
					</DropdownMenuItem>
					<DropdownMenuItem
						onClick={() => setSelectedAction("remove-admin")}
						disabled={!isAdmin}
					>
						{ACTION_CONFIG["remove-admin"].label}
					</DropdownMenuItem>
					<DropdownMenuSeparator />
					<DropdownMenuItem onClick={() => setSelectedAction("reset-tour")}>
						{ACTION_CONFIG["reset-tour"].label}
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>

			<Dialog
				open={selectedAction !== null}
				onOpenChange={(open) => {
					if (!open) setSelectedAction(null);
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
						<form
							action={formAction}
							className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end"
						>
							<input type="hidden" name="action" value={selectedAction ?? ""} />
							<Button
								type="button"
								variant="outline"
								onClick={() => setSelectedAction(null)}
								disabled={isPending}
							>
								Cancel
							</Button>
							<Button type="submit" disabled={isPending}>
								{isPending ? "Saving..." : "Confirm"}
							</Button>
						</form>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</>
	);
}
