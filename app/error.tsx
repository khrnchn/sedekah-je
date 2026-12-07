"use client";

import { AlertTriangle, RefreshCw } from "lucide-react";
import Link from "next/link";
import posthog from "posthog-js";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function RootError({
	error,
	retry,
}: {
	error: unknown;
	retry: () => void;
}) {
	useEffect(() => {
		posthog.captureException(error);
		console.error(error);
	}, [error]);

	return (
		<div className="flex min-h-[50dvh] flex-col items-center justify-center bg-background p-6">
			<div className="flex flex-col items-center space-y-4 text-center">
				<div className="rounded-full bg-red-500/10 p-3">
					<AlertTriangle className="h-8 w-8 text-red-500 dark:text-red-400" />
				</div>

				<div className="space-y-2">
					<h2 className="text-xl font-semibold text-foreground">
						Alamak, ada masalah
					</h2>
					<p className="max-w-sm text-sm text-muted-foreground">
						Halaman ini gagal dimuatkan buat sementara. Sila cuba lagi atau
						kembali ke laman utama.
					</p>
				</div>

				<div className="flex flex-col gap-2 sm:flex-row">
					<Button
						onClick={() => retry()}
						className="gap-2 bg-green-600 hover:bg-green-700"
					>
						<RefreshCw className="h-4 w-4" />
						Cuba lagi
					</Button>
					<Button asChild variant="outline" className="border-border">
						<Link href="/">Laman utama</Link>
					</Button>
				</div>
			</div>
		</div>
	);
}
