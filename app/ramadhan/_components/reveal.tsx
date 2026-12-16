"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
export function Reveal({ next, now }: { next: number | null; now: number }) {
	const router = useRouter();
	const [seconds, set] = useState(Math.ceil(((next ?? now) - now) / 1000));
	useEffect(() => {
		if (!next) return;
		const target = Date.now() + next - now;
		function tick() {
			const left = Math.ceil((target - Date.now()) / 1000);
			set(left);
			if (left <= 0) {
				clearInterval(timer);
				router.refresh();
			}
		}
		const timer = setInterval(tick, 1000);
		tick();
		return () => clearInterval(timer);
	}, [next, now, router]);
	if (!next || seconds <= 0) return null;
	return (
		<p className="text-center text-sm text-muted-foreground">
			Maghrib Kuala Lumpur ·{" "}
			{new Intl.DateTimeFormat("ms-MY", {
				timeZone: "Asia/Kuala_Lumpur",
				day: "numeric",
				month: "short",
				hour: "2-digit",
				minute: "2-digit",
			}).format(next)}{" "}
			· {Math.floor(seconds / 86400)}h {Math.floor(seconds / 3600) % 24}j{" "}
			{Math.floor(seconds / 60) % 60}m {seconds % 60}s
		</p>
	);
}
