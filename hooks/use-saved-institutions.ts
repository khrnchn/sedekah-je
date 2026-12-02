"use client";

import { useSyncExternalStore } from "react";
import {
	parseSavedInstitutions,
	SAVED_INSTITUTIONS_KEY,
	type SavedInstitution,
	type SavedInstitutionInput,
	toggleSavedInstitution,
} from "@/lib/features/saved-institutions/store";

const EMPTY: SavedInstitution[] = [];
const listeners = new Set<() => void>();

let cachedRaw: string | null | undefined;
let cachedValue: SavedInstitution[] = EMPTY;
let storageListenerAttached = false;

function readStorage(): SavedInstitution[] {
	if (typeof window === "undefined") return EMPTY;

	let raw: string | null = null;
	try {
		raw = window.localStorage.getItem(SAVED_INSTITUTIONS_KEY);
	} catch {
		return EMPTY;
	}

	if (raw !== cachedRaw) {
		cachedRaw = raw;
		cachedValue = parseSavedInstitutions(raw);
	}

	return cachedValue;
}

function emit() {
	for (const listener of listeners) listener();
}

function handleStorageEvent(event: StorageEvent) {
	if (event.key !== null && event.key !== SAVED_INSTITUTIONS_KEY) return;
	cachedRaw = undefined;
	emit();
}

function subscribe(listener: () => void) {
	listeners.add(listener);

	if (!storageListenerAttached) {
		window.addEventListener("storage", handleStorageEvent);
		storageListenerAttached = true;
	}

	return () => {
		listeners.delete(listener);
	};
}

function getSnapshot() {
	return readStorage();
}

function getServerSnapshot() {
	return EMPTY;
}

export function useSavedInstitutions() {
	return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function useIsInstitutionSaved(slug: string) {
	return useSavedInstitutions().some((saved) => saved.slug === slug);
}

/** Adds or removes an institution and notifies every mounted save button. */
export function toggleSaved(institution: SavedInstitutionInput) {
	const next = toggleSavedInstitution(readStorage(), institution);
	const raw = JSON.stringify(next);

	try {
		window.localStorage.setItem(SAVED_INSTITUTIONS_KEY, raw);
	} catch {
		// Storage can be full or disabled; keep the in-memory list usable.
	}

	cachedRaw = raw;
	cachedValue = next;
	emit();
}
