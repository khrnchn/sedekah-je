"use client";

import {
	BarChart,
	CalendarCheck,
	Bookmark,
	HeartHandshake,
	HelpCircle,
	Home,
	LayoutDashboard,
	Lightbulb,
	Loader2,
	LogIn,
	LogOut,
	MapPinned,
	Menu,
	Moon,
	Shuffle,
	User,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { RecordCalendar, RecordPanel } from "@/app/rekod/record-panel";
import { OnboardingSambungButton } from "@/components/onboarding/onboarding-sambung-button";
import { Button } from "@/components/ui/button";
import {
	Drawer,
	DrawerContent,
	DrawerDescription,
	DrawerHeader,
	DrawerTitle,
} from "@/components/ui/drawer";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/hooks/use-auth";
import { signInWithGoogle } from "@/lib/auth-client";
import { isCurrentGregorianYearRamadhanActive } from "@/lib/ramadhan";
import { cn } from "@/lib/utils";
import { ModeToggle } from "./mode-toggle";

const links = [
	{
		name: "Laman Utama",
		href: "/",
		icon: Home,
	},
	{
		name: "Simpan",
		href: "/simpan",
		icon: Bookmark,
	},
	{
		name: "Submission Saya",
		href: "/my-contributions",
		icon: LayoutDashboard,
	},
	{
		name: "Hantar QR",
		href: "/contribute",
		icon: HeartHandshake,
	},
	{
		name: "Quest",
		href: "/quest",
		icon: MapPinned,
	},
	{
		name: "Carta Penghantar QR",
		href: "/leaderboard",
		icon: BarChart,
	},
	{
		name: "Ramadhan",
		href: "/ramadhan",
		icon: Moon,
	},
];

const publicLinks = [
	{ name: "Laman Utama", href: "/", icon: Home },
	{ name: "Simpan", href: "/simpan", icon: Bookmark },
	{ name: "Hantar QR", href: "/contribute", icon: HeartHandshake },
	{ name: "Quest", href: "/quest", icon: MapPinned },
	{ name: "Carta Penghantar QR", href: "/leaderboard", icon: BarChart },
	{ name: "Ramadhan", href: "/ramadhan", icon: Moon },
];

interface HeaderProps {
	ramadhanActive?: boolean;
	compactMobileBrand?: boolean;
	/** Full-bleed app pages (e.g. Quest's map) need the header edge-to-edge too. */
	fluid?: boolean;
}

interface NavLinkItem {
	name: string;
	href: string;
	icon: typeof Home;
}

export const Header = ({ fluid = false, ramadhanActive }: HeaderProps = {}) => {
	const { user, isAuthenticated, isAdmin, signOut, isLoading } = useAuth();
	const pathname = usePathname();
	const [calendar, setCalendar] = useState(false);
	const [open, setOpen] = useState(false);
	const showRamadhanLink =
		ramadhanActive ?? isCurrentGregorianYearRamadhanActive();
	const mobileLinks: NavLinkItem[] = (isAuthenticated ? links : publicLinks)
		.map((link) => link as NavLinkItem)
		.filter((link) => showRamadhanLink || link.href !== "/ramadhan");
	mobileLinks.push(
		{ name: "Soalan Lazim", href: "/faq", icon: HelpCircle },
		{ name: "Peti Cadangan", href: "/cadangan", icon: Lightbulb },
	);
	const desktopLinks: NavLinkItem[] = publicLinks.filter(
		(link) =>
			link.href !== "/" &&
			// Simpan gets its own compact icon control on the right.
			link.href !== "/simpan" &&
			(showRamadhanLink || link.href !== "/ramadhan"),
	);

	const handleSignOut = async () => {
		setOpen(false);
		await signOut();
	};

	const handleLogin = async () => {
		if (isLoading) return;
		await signInWithGoogle();
	};

	const drawerContent = calendar ? (
		<DrawerContent
			className="max-h-[95dvh] overflow-y-auto p-4"
			aria-describedby={undefined}
		>
			<div className="flex items-center justify-between py-2">
				<DrawerTitle>Rekod Sedekah</DrawerTitle>
				<Button variant="ghost" onClick={() => setOpen(false)}>
					Tutup
				</Button>
			</div>
			<RecordCalendar />
		</DrawerContent>
	) : (
		<DrawerContent className="max-h-[95dvh] overflow-y-auto">
			<DrawerHeader>
				<DrawerTitle>
					{isAuthenticated ? `Hello, ${user?.name || "User"}` : "Menu"}
				</DrawerTitle>
				<DrawerDescription>
					{isAuthenticated
						? "Pautan navigasi untuk akaun anda"
						: "Terokai ciri sedekah.je"}
				</DrawerDescription>
			</DrawerHeader>
			<div className="grid grid-cols-2 gap-2 p-4">
				{isAuthenticated && (
					<div className="col-span-2">
						<OnboardingSambungButton
							variant="outline"
							size="sm"
							className="w-full"
						/>
					</div>
				)}
				<button
					type="button"
					className="flex flex-col items-center justify-center gap-1 rounded-lg p-3 text-xs font-medium hover:bg-primary/10"
					onClick={() => setCalendar(true)}
				>
					<CalendarCheck className="size-5" />
					Rekod Sedekah
				</button>
				{mobileLinks.map((link) => (
					<Link
						key={link.href}
						href={link.href}
						onClick={() => setOpen(false)}
						className={cn(
							"flex flex-col items-center justify-center rounded-lg p-3 transition-colors hover:bg-primary/10 hover:text-primary",
							pathname === link.href && "bg-primary/10 text-primary",
						)}
					>
						<link.icon className="size-5" />
						<span className="mt-1 text-xs font-medium">{link.name}</span>
					</Link>
				))}
				{isAuthenticated && isAdmin && (
					<Link
						href="/admin/dashboard"
						onClick={() => setOpen(false)}
						className={cn(
							"flex flex-col items-center justify-center rounded-lg p-3 transition-colors hover:bg-primary/10 hover:text-primary",
							pathname === "/admin/dashboard" && "bg-primary/10 text-primary",
						)}
					>
						<LayoutDashboard className="size-5" />
						<span className="mt-1 text-xs font-medium">Admin Panel</span>
					</Link>
				)}
			</div>
			<div className="border-t p-4">
				{isAuthenticated ? (
					<Button
						variant="ghost"
						className="flex w-full items-center justify-center text-destructive"
						onClick={handleSignOut}
					>
						<LogOut className="mr-2 size-5" />
						<span className="text-sm font-medium">Log Keluar</span>
					</Button>
				) : (
					<Button
						asChild
						variant="default"
						className="flex w-full items-center justify-center"
					>
						<Link href="/auth" onClick={() => setOpen(false)}>
							<LogIn className="mr-2 size-5" />
							<span className="text-sm font-medium">Log Masuk</span>
						</Link>
					</Button>
				)}
			</div>
		</DrawerContent>
	);

	return (
		<header className="border-b border-border/70 bg-background">
			<div
				className={cn(
					"mx-auto flex h-14 w-full items-center gap-2 px-4 sm:h-16 sm:px-6 lg:px-8",
					!fluid && "max-w-7xl",
				)}
			>
				<Drawer open={open} onOpenChange={setOpen}>
					<Button
						variant="outline"
						size="icon"
						className="toolbar-control shrink-0 md:hidden"
						onClick={() => {
							setCalendar(false);
							setOpen(true);
						}}
						aria-label="Buka menu"
						data-tour="nav-menu"
					>
						<Menu className="size-4" />
					</Button>
					{drawerContent}
				</Drawer>

				<Link
					href="/"
					className="mr-auto flex items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:mr-4"
				>
					<Image
						className="max-[359px]:hidden md:max-[860px]:hidden"
						src="/masjid.svg"
						alt=""
						width={28}
						height={28}
						priority
					/>
					<span className="text-lg font-extrabold tracking-[-0.035em] text-foreground">
						sedekah<span className="text-primary">.je</span>
					</span>
				</Link>

				<nav
					aria-label="Navigasi utama"
					className="hidden items-center gap-0.5 md:flex"
					data-tour="nav-desktop"
				>
					{desktopLinks.map((link) => {
						const isActive = pathname === link.href;
						return (
							<Link
								key={link.href}
								href={link.href}
								aria-current={isActive ? "page" : undefined}
								className={cn(
									"rounded-md px-1.5 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground lg:px-3",
									isActive && "text-foreground",
								)}
							>
								{link.name}
							</Link>
						);
					})}
				</nav>

				<div className="ml-auto flex items-center gap-2 md:max-lg:gap-1">
					{pathname !== "/simpan" && <RecordPanel toolbar />}
					<Button
						asChild
						variant="outline"
						className="toolbar-control size-10 p-0 xl:w-auto xl:gap-2 xl:px-3"
					>
						<Link href="/simpan" aria-label="Institusi disimpan">
							<Bookmark className="size-4" />
							<span className="hidden xl:inline">Simpan</span>
						</Link>
					</Button>
					<Button
						asChild
						variant="outline"
						className={cn(
							"toolbar-control size-10 p-0 xl:w-auto xl:gap-2 xl:px-3",
							// The homepage has a floating Rawak pill on mobile.
							pathname === "/" && "hidden md:inline-flex",
						)}
					>
						<Link href="/rawak" aria-label="Sedekah Rawak">
							<Shuffle className="size-4" />
							<span className="hidden xl:inline">Sedekah Rawak</span>
						</Link>
					</Button>
					<ModeToggle className="toolbar-control" />
					{isAuthenticated ? (
						<DropdownMenu>
							<DropdownMenuTrigger asChild>
								<Button
									variant="outline"
									size="sm"
									className="toolbar-control hidden h-10 gap-2 md:inline-flex"
								>
									<User className="size-4" />
									<span className="max-w-[12ch] truncate">
										{user?.name?.split(" ")[0] || "Akaun"}
									</span>
								</Button>
							</DropdownMenuTrigger>
							<DropdownMenuContent align="end" className="w-56">
								<DropdownMenuLabel className="truncate">
									{user?.name || "Akaun"}
								</DropdownMenuLabel>
								<OnboardingSambungButton
									variant="ghost"
									size="sm"
									className="w-full justify-start"
								/>
								<DropdownMenuSeparator />
								<DropdownMenuItem asChild>
									<Link href="/my-contributions">
										<LayoutDashboard className="mr-2 size-4" />
										Submission Saya
									</Link>
								</DropdownMenuItem>
								{isAdmin && (
									<DropdownMenuItem asChild>
										<Link href="/admin/dashboard">
											<LayoutDashboard className="mr-2 size-4" />
											Admin Panel
										</Link>
									</DropdownMenuItem>
								)}
								<DropdownMenuItem asChild>
									<Link href="/faq">
										<HelpCircle className="mr-2 size-4" />
										Soalan Lazim
									</Link>
								</DropdownMenuItem>
								<DropdownMenuItem asChild>
									<Link href="/cadangan">
										<Lightbulb className="mr-2 size-4" />
										Peti Cadangan
									</Link>
								</DropdownMenuItem>
								<DropdownMenuSeparator />
								<DropdownMenuItem
									className="text-destructive focus:text-destructive"
									onSelect={() => signOut()}
								>
									<LogOut className="mr-2 size-4" />
									Log Keluar
								</DropdownMenuItem>
							</DropdownMenuContent>
						</DropdownMenu>
					) : (
						<Button
							variant="default"
							size="sm"
							className="hidden h-10 gap-2 md:inline-flex"
							onClick={handleLogin}
							disabled={isLoading}
						>
							{isLoading ? (
								<Loader2 className="size-4 animate-spin" />
							) : (
								<LogIn className="size-4" />
							)}
							Log Masuk
						</Button>
					)}
				</div>
			</div>
		</header>
	);
};
