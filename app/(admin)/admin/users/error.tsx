"use client";

import posthog from "posthog-js";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function UsersError({
	error,
	reset,
}: {
	error: Error & { digest?: string };
	reset: () => void;
}) {
	useEffect(() => {
		posthog.captureException(error);
		console.error("Users module error:", error);
	}, [error]);

	return (
		<div className="flex h-[400px] flex-col items-center justify-center space-y-4">
			<div className="text-center">
				<h2 className="text-xl font-semibold text-destructive">
					Failed to load users
				</h2>
				<p className="mt-2 text-sm text-muted-foreground">
					There was an error loading the users data. Please try again.
				</p>
			</div>
			<Button onClick={reset} variant="outline">
				Try again
			</Button>
		</div>
	);
}
