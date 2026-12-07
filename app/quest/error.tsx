"use client";

import { AlertTriangle, RefreshCw } from "lucide-react";
import Link from "next/link";
import posthog from "posthog-js";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function QuestError({
	error,
	reset,
}: {
	error: Error & { digest?: string };
	reset: () => void;
}) {
	useEffect(() => {
		posthog.captureException(error);
		console.error("Quest error:", error);
	}, [error]);

	return (
		<div className="flex min-h-[50dvh] flex-col items-center justify-center bg-background p-6">
			<div className="flex flex-col items-center space-y-4 text-center">
				<div className="rounded-full bg-red-500/10 p-3">
					<AlertTriangle className="h-8 w-8 text-red-500 dark:text-red-400" />
				</div>

				<div className="space-y-2">
					<h2 className="text-xl font-semibold text-foreground">
						Something went wrong
					</h2>
					<p className="max-w-sm text-sm text-muted-foreground">
						We hit a temporary problem. Try again or go back to the home page.
					</p>
				</div>

				<div className="flex flex-col gap-2 sm:flex-row">
					<Button
						onClick={() => reset()}
						variant="default"
						className="gap-2 bg-green-600 hover:bg-green-700"
					>
						<RefreshCw className="h-4 w-4" />
						Try again
					</Button>
					<Button asChild variant="outline" className="border-border">
						<Link href="/">Home</Link>
					</Button>
				</div>

				{process.env.NODE_ENV === "development" && (
					<details className="mt-4 w-full max-w-lg">
						<summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground">
							Error details (development)
						</summary>
						<pre className="mt-2 max-h-32 overflow-auto rounded-md bg-muted p-3 text-xs text-muted-foreground">
							{error.message}
							{error.stack && `\n\n${error.stack}`}
						</pre>
					</details>
				)}
			</div>
		</div>
	);
}
