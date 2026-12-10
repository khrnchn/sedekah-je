"use client";

import { Check, ChevronsUpDown, Pencil } from "lucide-react";
import { forwardRef, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Command,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
} from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import { findCanonicalTown, getTownsForState } from "@/lib/city-town";
import { cn } from "@/lib/utils";

type CityTownPickerProps = {
	id: string;
	value: string;
	state?: string | null;
	onChange: (value: string) => void;
	onBlur?: () => void;
	disabled?: boolean;
	invalid?: boolean;
	className?: string;
	placeholder?: string;
};

export const CityTownPicker = forwardRef<
	HTMLButtonElement,
	CityTownPickerProps
>(function CityTownPicker(
	{
		id,
		value,
		state,
		onChange,
		onBlur,
		disabled = false,
		invalid = false,
		className,
		placeholder = "Cari bandar",
	},
	ref,
) {
	const towns = getTownsForState(state);
	const selectedTown = findCanonicalTown(state, value);
	const [open, setOpen] = useState(false);
	const [query, setQuery] = useState("");
	const [customMode, setCustomMode] = useState(
		() => Boolean(value.trim()) && !findCanonicalTown(state, value),
	);
	const [stateReviewWarning, setStateReviewWarning] = useState(false);
	const [focusCustomInput, setFocusCustomInput] = useState(false);
	const customInputRef = useRef<HTMLInputElement>(null);
	const previousStateRef = useRef(state);
	const previousValueRef = useRef(value);

	useEffect(() => {
		const previousState = previousStateRef.current;
		const previousValue = previousValueRef.current;
		previousStateRef.current = state;
		previousValueRef.current = value;
		if (previousState === state) return;

		if (!value.trim()) {
			setStateReviewWarning(false);
			return;
		}

		if (findCanonicalTown(state, value)) {
			setCustomMode(false);
			setStateReviewWarning(false);
		} else {
			setCustomMode(true);
			// Map and geolocation autofill set state and city together, so the
			// pair is already consistent. Only warn when the user moves the
			// state away from a city they already had.
			setStateReviewWarning(Boolean(previousState) && previousValue === value);
		}
	}, [state, value]);

	// Map and geolocation autofill can write a name that is not in the snapshot.
	// Show it as a custom value instead of leaving it stuck behind the list.
	useEffect(() => {
		if (customMode || !value.trim()) return;
		if (!findCanonicalTown(state, value)) setCustomMode(true);
	}, [state, value, customMode]);

	useEffect(() => {
		if (!focusCustomInput) return;
		customInputRef.current?.focus();
		setFocusCustomInput(false);
	}, [focusCustomInput]);

	const triggerLabel = value.trim()
		? value
		: customMode
			? "Lain-lain"
			: state
				? placeholder
				: "Pilih negeri dahulu";

	function handleOpenChange(nextOpen: boolean) {
		setOpen(nextOpen);
		if (!nextOpen) setQuery("");
	}

	function handleSelectTown(town: string) {
		onChange(town);
		setCustomMode(false);
		setStateReviewWarning(false);
		setOpen(false);
	}

	function handleSelectOther() {
		setCustomMode(true);
		setStateReviewWarning(false);
		setOpen(false);
		setFocusCustomInput(true);
	}

	return (
		<div className="space-y-1.5">
			<Popover open={open} onOpenChange={handleOpenChange}>
				<PopoverTrigger asChild>
					<Button
						ref={ref}
						id={id}
						type="button"
						variant="outline"
						role="combobox"
						aria-expanded={open}
						aria-controls={`${id}-listbox`}
						aria-haspopup="listbox"
						aria-invalid={invalid}
						aria-describedby={
							stateReviewWarning ? `${id}-state-warning` : undefined
						}
						disabled={disabled || !state}
						onBlur={onBlur}
						className={cn(
							"w-full justify-between px-3 text-left font-normal",
							!value.trim() && "text-muted-foreground",
							className,
						)}
					>
						<span className="truncate">{triggerLabel}</span>
						<ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
					</Button>
				</PopoverTrigger>
				<PopoverContent
					align="start"
					className="w-[var(--radix-popover-trigger-width)] p-0"
				>
					<Command>
						<CommandInput
							value={query}
							onValueChange={setQuery}
							placeholder={`Cari bandar di ${state}`}
							aria-label={`Cari bandar di ${state}`}
						/>
						<CommandList id={`${id}-listbox`}>
							<CommandEmpty>
								Tiada bandar sepadan. Pilih Lain-lain untuk taip sendiri.
							</CommandEmpty>
							<CommandGroup>
								{towns.map((town) => (
									<CommandItem
										key={town}
										value={town}
										onSelect={() => handleSelectTown(town)}
									>
										<Check
											className={cn(
												"h-4 w-4",
												selectedTown === town ? "opacity-100" : "opacity-0",
											)}
										/>
										{town}
									</CommandItem>
								))}
							</CommandGroup>
						</CommandList>
						<div className="border-t p-1">
							<button
								type="button"
								onClick={handleSelectOther}
								className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm outline-none hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:outline-none"
							>
								<Pencil className="h-4 w-4" />
								<span>Lain-lain</span>
								<span className="ml-auto text-xs text-muted-foreground">
									Taip sendiri
								</span>
							</button>
						</div>
					</Command>
				</PopoverContent>
			</Popover>

			{customMode && (
				<Input
					ref={customInputRef}
					id={`${id}-custom`}
					type="text"
					value={value}
					onChange={(event) => {
						onChange(event.target.value);
						setStateReviewWarning(false);
					}}
					onBlur={onBlur}
					disabled={disabled || !state}
					placeholder="Taip nama bandar"
					autoComplete="address-level2"
					aria-label="Nama bandar"
					aria-invalid={invalid}
					aria-describedby={
						stateReviewWarning ? `${id}-state-warning` : undefined
					}
					className={cn("h-10", className)}
				/>
			)}

			{stateReviewWarning && (
				<output
					id={`${id}-state-warning`}
					className="block text-xs text-amber-700 dark:text-amber-300"
				>
					Bandar ini tiada dalam negeri yang dipilih. Sila semak semula.
				</output>
			)}
		</div>
	);
});
