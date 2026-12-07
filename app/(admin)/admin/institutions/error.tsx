"use client";

import posthog from "posthog-js";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function InstitutionsError({
	error,
	reset,
}: {
	error: Error & { digest?: string };
	reset: () => void;
}) {
	useEffect(() => {
		posthog.captureException(error);
		console.error("Institutions module error:", error);
	}, [error]);

	return (
		<div className="flex h-[400px] flex-col items-center justify-center space-y-4">
			<div className="text-center">
				<h2 className="text-xl font-semibold text-destructive">
					Failed to load institutions
				</h2>
				<p className="mt-2 text-sm text-muted-foreground">
					There was an error loading the institutions data. Please try again.
				</p>
				{process.env.NODE_ENV === "development" && (
					<details className="mt-4 text-left">
						<summary className="cursor-pointer text-sm text-muted-foreground">
							Error details (development only)
						</summary>
						<pre className="mt-2 max-w-md overflow-auto rounded bg-muted p-2 text-xs">
							{error.message}
						</pre>
					</details>
				)}
			</div>
			<Button onClick={reset} variant="outline">
				Try again
			</Button>
		</div>
	);
}
