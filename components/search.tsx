import { Search as SearchIcon } from "lucide-react";
import type React from "react";
import { useEffect, useRef, useState } from "react";
import { useHotkeys } from "react-hotkeys-hook";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { Kbd } from "./kbd";

type SearchProps = {
	onSearchChange: (query: string) => void;
	className?: string;
	initialValue?: string;
	hideShortcut?: boolean;
};

const Search = ({
	onSearchChange,
	className,
	initialValue,
	hideShortcut = false,
}: SearchProps) => {
	const [searchValue, setSearchValue] = useState(initialValue || "");
	const [isMac, setIsMac] = useState(false);
	const [isFocused, setIsFocused] = useState(false);
	const showShortcut = !hideShortcut && !isFocused && searchValue.length === 0;

	useEffect(() => {
		setSearchValue(initialValue || "");
	}, [initialValue]);

	useEffect(() => {
		// Detect if user is on macOS
		setIsMac(
			typeof window !== "undefined" &&
				/(Mac|iPhone|iPod|iPad)/i.test(navigator.platform),
		);
	}, []);

	const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		const value = e.target.value;
		setSearchValue(value);
		onSearchChange(value);
	};

	const inputRef = useRef<HTMLInputElement>(null);

	// mod = Cmd on Mac, Ctrl on Windows/Linux (react-hotkeys-hook doesn't parse "cmd")
	useHotkeys("mod+k", (e) => {
		e.preventDefault();
		inputRef.current?.focus();
	});

	return (
		<div className={cn("w-full relative", className)}>
			<Input
				ref={inputRef}
				startIcon={SearchIcon}
				type="search"
				placeholder="Cari masjid/surau/institusi..."
				className={cn(
					"w-full rounded-md text-sm",
					showShortcut ? "pr-3 sm:pr-16" : "pr-3",
				)}
				value={searchValue}
				onChange={handleSearchChange}
				onFocus={() => setIsFocused(true)}
				onBlur={() => setIsFocused(false)}
			/>
			{showShortcut && (
				<div className="absolute right-3 top-1/2 -translate-y-1/2 hidden items-center gap-1 pointer-events-none sm:flex">
					<Kbd variant="outline">{isMac ? "⌘" : "Ctrl"}</Kbd>
					<Kbd variant="outline">K</Kbd>
				</div>
			)}
		</div>
	);
};

export default Search;
