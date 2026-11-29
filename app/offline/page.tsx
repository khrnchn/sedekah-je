import { Button } from "@/components/ui/button";

export default function OfflinePage() {
	return (
		<div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-center">
			<div className="max-w-md space-y-4">
				<h1 className="text-2xl font-bold text-foreground">
					Anda Sedang Offline
				</h1>
				<p className="text-muted-foreground">
					Tiada sambungan internet. Sila semak sambungan anda dan cuba lagi.
				</p>
				{/* The service worker serves this page under the failed URL, so a JS-free GET submit retries that URL. */}
				<form method="get">
					<Button type="submit">Cuba Lagi</Button>
				</form>
			</div>
		</div>
	);
}
