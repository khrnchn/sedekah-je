import { useCallback, useEffect, useRef, useState } from "react";

const dismissedKey = "sedekah-je-nearest-dismissed";

function dismissed() {
	try {
		return sessionStorage.getItem(dismissedKey) === "1";
	} catch {
		return false;
	}
}

type Reading = { center: [number, number]; accuracy: number };
type State = "idle" | "offer" | "loading" | "error" | Reading;

export function useNearestLocation(enabled: boolean) {
	const [state, setState] = useState<State>("idle");
	const generation = useRef(0);
	const invalidate = useCallback(() => {
		generation.current++;
	}, []);

	const dismiss = useCallback(() => {
		try {
			sessionStorage.setItem(dismissedKey, "1");
		} catch {
			// Storage can be unavailable in private browsing.
		}
		setState("idle");
	}, []);

	const request = useCallback(() => {
		const id = ++generation.current;
		setState("loading");
		navigator.geolocation.getCurrentPosition(
			({ coords }) => {
				if (id !== generation.current) return;
				setState({
					center: [coords.latitude, coords.longitude],
					accuracy: coords.accuracy,
				});
			},
			(error) => {
				if (id !== generation.current) return;
				if (error.code === 1) dismiss();
				else setState("error");
			},
			{ maximumAge: 0, enableHighAccuracy: true, timeout: 10000 },
		);
	}, [dismiss]);

	useEffect(() => {
		if (!enabled || !navigator.geolocation) return;
		const id = ++generation.current;
		let permission: PermissionStatus | undefined;
		async function start() {
			try {
				permission = await navigator.permissions?.query({
					name: "geolocation",
				});
			} catch {
				// Offer the explicit action when permission cannot be inspected.
			}
			if (id !== generation.current) return;
			if (permission)
				permission.onchange = () => {
					if (permission?.state !== "granted") {
						invalidate();
						dismiss();
					}
				};
			if (permission?.state === "denied") setState("idle");
			else if (permission?.state === "granted") request();
			else setState(dismissed() ? "idle" : "offer");
		}
		void start();
		return () => {
			invalidate();
			if (permission) permission.onchange = null;
		};
	}, [enabled, request, dismiss, invalidate]);

	return { state: enabled ? state : ("idle" as const), dismiss, request };
}
