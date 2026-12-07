"use client";

import posthog from "posthog-js";
import { useEffect } from "react";
import "./globals.css";

export default function GlobalError({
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
		<html lang="ms">
			<body className="bg-background">
				<title>Ralat | Sedekah Je</title>
				<main className="flex min-h-dvh flex-col items-center justify-center p-6 text-center">
					<div className="space-y-2">
						<h1 className="text-xl font-semibold text-foreground">
							Alamak, ada masalah
						</h1>
						<p className="max-w-sm text-sm text-muted-foreground">
							Sedekah Je gagal dimuatkan buat sementara. Sila cuba lagi atau
							kembali ke laman utama.
						</p>
					</div>
					<div className="mt-4 flex flex-col gap-2 sm:flex-row">
						<button
							type="button"
							onClick={() => retry()}
							className="rounded-md bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700"
						>
							Cuba lagi
						</button>
						{/* oxlint-disable-next-line nextjs/no-html-link-for-pages -- Full reload: the root layout itself failed, so client navigation may not recover. */}
						<a
							href="/"
							className="rounded-md border border-border px-4 py-2 text-sm font-medium text-foreground"
						>
							Laman utama
						</a>
					</div>
				</main>
			</body>
		</html>
	);
}
