"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { closes } from "@/lib/ramadan-voting";

export function DisclaimerModal() {
	const [isOpen, setIsOpen] = useState(false);

	useEffect(() => {
		try {
			// Keep the voting banner visible while the Ramadan ballot is open.
			if (Date.now() < closes) return;
			if (!localStorage.getItem("hasSeenSignInAnnouncement")) {
				setIsOpen(true);
			}
		} catch {}
	}, []);

	const handleOpenChange = (open: boolean) => {
		setIsOpen(open);
		if (open) return;
		try {
			localStorage.setItem("hasSeenSignInAnnouncement", "true");
		} catch {}
	};

	return (
		<Dialog open={isOpen} onOpenChange={handleOpenChange}>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>Berita Gembira!</DialogTitle>
					<DialogDescription>
						Selamat datang ke SedekahJe. Kini anda boleh menyumbang QR kod!
					</DialogDescription>
				</DialogHeader>
				<div className="py-4">
					<p>
						Kami dengan sukacitanya mengumumkan bahawa anda kini boleh log masuk
						untuk menyumbang QR kod ke dalam direktori SedekahJe.
					</p>
					<p className="mt-2">
						Dengan menyumbang, anda membantu masyarakat Malaysia untuk mencari
						dan menggunakan QR kod derma dengan lebih mudah.
					</p>
					<p className="mt-4">
						Mulakan sumbangan anda hari ini dan bantu kami mengembangkan
						direktori QR kod yang lebih komprehensif untuk semua!
					</p>
				</div>
				<DialogFooter>
					<Button variant="outline" onClick={() => handleOpenChange(false)}>
						Nanti dulu
					</Button>
					<Button asChild>
						<Link href="/contribute" onClick={() => handleOpenChange(false)}>
							Hantar QR
						</Link>
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
