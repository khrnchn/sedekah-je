"use client";

import { CheckCircle2, Send } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
	Select,
	SelectTrigger,
	SelectValue,
	SelectContent,
	SelectItem,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { categories, categoryLabels } from "@/lib/suggestion-categories";
import { submitSuggestion } from "./action";

export default function SuggestionForm() {
	const [category, setCategory] = useState("");
	const [message, setMessage] = useState("");
	const [pending, setPending] = useState(false);
	const [sent, setSent] = useState(false);
	const [error, setError] = useState<string | null>(null);
	if (sent)
		return (
			<div className="space-y-5">
				<output className="flex items-center gap-2 font-medium">
					<CheckCircle2 className="size-5 shrink-0 text-primary" />
					Terima kasih! Kami dah terima cadangan anda.
				</output>
				<Button variant="outline" onClick={() => setSent(false)}>
					Tulis cadangan lain
				</Button>
			</div>
		);
	return (
		<form
			className="space-y-5"
			onSubmit={async (event) => {
				event.preventDefault();
				if (pending || !category || !message.trim()) return;
				setPending(true);
				setError(null);
				try {
					const failure = await submitSuggestion(message, category);
					if (failure) setError(failure);
					else {
						setSent(true);
						setCategory("");
						setMessage("");
					}
				} catch {
					setError("Cadangan gagal dihantar. Sila cuba lagi.");
				} finally {
					setPending(false);
				}
			}}
		>
			<div className="space-y-2">
				<Label htmlFor="category">Kategori</Label>
				<Select
					required
					disabled={pending}
					value={category}
					onValueChange={(value) => {
						setCategory(value);
						setError(null);
					}}
				>
					<SelectTrigger id="category" className="h-12 w-full text-base">
						<SelectValue placeholder="Pilih kategori" />
					</SelectTrigger>
					<SelectContent>
						{categories.map((key) => (
							<SelectItem key={key} value={key}>
								{categoryLabels[key]}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			</div>
			<div className="space-y-2">
				<div className="flex items-center justify-between">
					<Label htmlFor="idea">Cadangan anda</Label>
					<span className="text-xs tabular-nums text-muted-foreground">
						{message.length}/1000
					</span>
				</div>
				<Textarea
					id="idea"
					aria-describedby="privacy"
					required
					maxLength={1000}
					readOnly={pending}
					value={message}
					onChange={(e) => {
						setMessage(e.target.value);
						setError(null);
					}}
					className="min-h-44"
					placeholder="Contohnya, saya nak cari surau mengikut daerah…"
				/>
				<p id="privacy" className="text-sm text-muted-foreground">
					Hanya pentadbir boleh membaca cadangan ini. Elakkan berkongsi maklumat
					peribadi.
				</p>
			</div>
			{error && (
				<p role="alert" className="text-sm text-destructive">
					{error}
				</p>
			)}
			<Button
				className="w-full gap-2 sm:w-auto"
				disabled={pending || !category || !message.trim()}
			>
				<Send className="size-4" />
				{pending ? "Menghantar…" : "Hantar cadangan"}
			</Button>
		</form>
	);
}
