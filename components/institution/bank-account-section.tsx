"use client";

import {
	Check,
	ChevronsUpDown,
	Copy,
	ExternalLink,
	Info,
	Loader2,
	Plus,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
	Command,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
} from "@/components/ui/command";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import { useAuth } from "@/hooks/use-auth";
import { type Bank, getBank, selectableBanks } from "@/lib/banks";
import {
	type SubmitBankAccountState,
	submitBankAccount,
} from "@/lib/features/bank-account/actions";
import type { PublicBankAccount } from "@/lib/queries/public-institution";
import { cn } from "@/lib/utils";
import { ReportQrButton } from "./report-qr-button";

type Props = {
	institutionId: number;
	institutionName: string;
	accounts: PublicBankAccount[];
};

const fieldErrorClass = "text-xs text-destructive";

function formatAccountNumber(accountNumber: string) {
	return accountNumber.replace(/(\d{4})(?=\d)/g, "$1 ");
}

export function BankAccountSection({
	institutionId,
	institutionName,
	accounts,
}: Props) {
	const { isAuthenticated, isLoading } = useAuth();
	const [open, setOpen] = useState(false);
	const [bankOpen, setBankOpen] = useState(false);
	const [selectedBank, setSelectedBank] = useState<Bank | null>(null);
	const [formKey, setFormKey] = useState(0);
	const [copiedId, setCopiedId] = useState<number | null>(null);
	const [state, formAction, pending] = useActionState<
		SubmitBankAccountState,
		FormData
	>(submitBankAccount, { status: "idle" });

	useEffect(() => {
		if (state.status === "success") {
			toast.success(state.message);
			setOpen(false);
			setSelectedBank(null);
			setFormKey((key) => key + 1);
		} else if (state.status === "error" && !state.fieldErrors) {
			toast.error(state.message);
		}
	}, [state]);

	const fieldErrors = state.status === "error" ? state.fieldErrors : undefined;

	const handleOpenChange = (next: boolean) => {
		setOpen(next);
		if (!next) {
			setSelectedBank(null);
			setFormKey((key) => key + 1);
		}
	};

	return (
		<section
			aria-labelledby="institution-bank-accounts"
			className="rounded-xl border border-border bg-card p-5 sm:p-6"
		>
			<div className="flex flex-wrap items-center justify-between gap-3">
				<h2
					id="institution-bank-accounts"
					className="text-base font-bold tracking-[-0.01em] text-foreground"
				>
					Akaun bank
					{accounts.length > 0 && (
						<span className="ml-1.5 font-normal text-muted-foreground">
							({accounts.length})
						</span>
					)}
				</h2>
				{isLoading ? (
					<Button type="button" variant="outline" size="sm" disabled>
						<Loader2 className="size-4 animate-spin" aria-hidden />
						Memuatkan
					</Button>
				) : isAuthenticated ? (
					<Button
						type="button"
						variant="outline"
						size="sm"
						className="gap-1.5"
						onClick={() => setOpen(true)}
					>
						<Plus className="size-4" aria-hidden />
						Tambah akaun
					</Button>
				) : (
					<Button asChild variant="outline" size="sm" className="gap-1.5">
						<Link href="/auth">
							<Plus className="size-4" aria-hidden />
							Tambah akaun
						</Link>
					</Button>
				)}
			</div>

			{accounts.length === 0 ? (
				<p className="mt-4 text-sm text-muted-foreground">
					Tiada akaun bank lagi.
				</p>
			) : (
				<>
					<ul className="mt-3 divide-y divide-border">
						{accounts.map((account) => {
							const isCopied = copiedId === account.id;
							const logo = getBank(account.bankId)?.logo;
							return (
								<li key={account.id} className="py-3 first:pt-1 last:pb-1">
									{account.purpose && (
										<p className="mb-1.5 text-sm font-semibold text-foreground">
											{account.purpose}
										</p>
									)}
									<div className="flex items-start gap-3">
										{logo && (
											<Image
												src={logo}
												alt=""
												width={40}
												height={40}
												unoptimized
												className="mt-0.5 size-10 shrink-0 rounded-lg ring-1 ring-border"
											/>
										)}
										<div className="min-w-0 flex-1">
											<div className="flex items-start justify-between gap-2">
												<p
													className={
														account.purpose
															? "text-xs text-muted-foreground"
															: "text-sm font-semibold text-foreground"
													}
												>
													{account.bankName}
												</p>
												<ReportQrButton
													institutionId={institutionId}
													institutionName={institutionName}
													bankAccount={{
														id: account.id,
														label: `${account.bankName} ${account.accountNumber}`,
													}}
												/>
											</div>
											<div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
												<p className="min-w-0 select-all font-mono text-base font-semibold tabular-nums tracking-wide text-foreground sm:text-lg">
													{formatAccountNumber(account.accountNumber)}
												</p>
												<Button
													type="button"
													variant={isCopied ? "secondary" : "outline"}
													size="sm"
													className="shrink-0 gap-1.5"
													aria-label={`Salin nombor akaun ${account.bankName}`}
													onClick={async () => {
														try {
															await navigator.clipboard.writeText(
																account.accountNumber,
															);
															setCopiedId(account.id);
															setTimeout(
																() =>
																	setCopiedId((current) =>
																		current === account.id ? null : current,
																	),
																2000,
															);
														} catch {
															toast.error(
																"Nombor akaun tidak dapat disalin. Sila salin secara manual.",
															);
														}
													}}
												>
													{isCopied ? (
														<Check className="size-3.5" aria-hidden />
													) : (
														<Copy className="size-3.5" aria-hidden />
													)}
													<span aria-live="polite">
														{isCopied ? "Disalin" : "Salin"}
													</span>
												</Button>
											</div>
											<p className="mt-1 text-sm font-medium text-foreground/80">
												{account.accountHolder}
											</p>
											{account.sourceUrl && (
												<a
													href={account.sourceUrl}
													target="_blank"
													rel="noopener noreferrer nofollow"
													className="mt-0.5 inline-flex max-w-full items-center gap-1 text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
												>
													<span className="truncate">
														Sumber: {new URL(account.sourceUrl).hostname}
													</span>
													<ExternalLink
														className="size-3 shrink-0"
														aria-hidden
													/>
												</a>
											)}
										</div>
									</div>
								</li>
							);
						})}
					</ul>
					<p className="mt-2 flex items-start gap-2 rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
						<Info className="mt-px size-3.5 shrink-0" aria-hidden />
						Sahkan nama penerima dalam aplikasi bank anda sebelum memindahkan
						wang.
					</p>
				</>
			)}

			<Dialog open={open} onOpenChange={handleOpenChange}>
				<DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-lg">
					<form key={formKey} action={formAction} className="grid gap-4">
						<DialogHeader>
							<DialogTitle>Hantar maklumat akaun bank</DialogTitle>
							<DialogDescription>
								Maklumat akan disemak oleh admin sebelum dipaparkan untuk{" "}
								{institutionName}.
							</DialogDescription>
						</DialogHeader>

						<input type="hidden" name="institutionId" value={institutionId} />
						<input type="hidden" name="bankId" value={selectedBank?.id ?? ""} />

						<div className="grid gap-2">
							<label
								htmlFor="bank-account-bank"
								className="text-sm font-medium text-foreground"
							>
								Bank
							</label>
							<Popover open={bankOpen} onOpenChange={setBankOpen}>
								<PopoverTrigger asChild>
									<Button
										id="bank-account-bank"
										type="button"
										variant="outline"
										// oxlint-disable-next-line jsx-a11y/role-has-required-aria-props -- Radix PopoverTrigger sets aria-controls.
										role="combobox"
										aria-expanded={bankOpen}
										aria-haspopup="listbox"
										className="w-full justify-between font-normal"
									>
										<span className="flex min-w-0 items-center gap-2">
											{selectedBank?.logo && (
												<Image
													src={selectedBank.logo}
													alt=""
													width={20}
													height={20}
													unoptimized
													className="size-5 shrink-0 rounded"
												/>
											)}
											<span className="truncate">
												{selectedBank?.name ?? "Pilih bank"}
											</span>
										</span>
										<ChevronsUpDown
											className="size-4 shrink-0 opacity-50"
											aria-hidden
										/>
									</Button>
								</PopoverTrigger>
								<PopoverContent
									align="start"
									className="w-[var(--radix-popover-trigger-width)] p-0"
								>
									<Command>
										<CommandInput placeholder="Cari bank..." />
										<CommandList>
											<CommandEmpty>Bank tidak dijumpai.</CommandEmpty>
											<CommandGroup>
												{selectableBanks.map((bank) => (
													<CommandItem
														key={bank.id}
														value={bank.name}
														keywords={[...bank.aliases]}
														onSelect={() => {
															setSelectedBank(bank);
															setBankOpen(false);
														}}
													>
														<Check
															className={cn(
																"mr-2 size-4",
																selectedBank?.id === bank.id
																	? "opacity-100"
																	: "opacity-0",
															)}
															aria-hidden
														/>
														{bank.logo ? (
															<Image
																src={bank.logo}
																alt=""
																width={20}
																height={20}
																unoptimized
																className="mr-2 size-5 shrink-0 rounded"
															/>
														) : (
															<span
																className="mr-2 size-5 shrink-0"
																aria-hidden
															/>
														)}
														{bank.name}
													</CommandItem>
												))}
											</CommandGroup>
										</CommandList>
									</Command>
								</PopoverContent>
							</Popover>
							{fieldErrors?.bankId?.map((message) => (
								<p key={message} className={fieldErrorClass}>
									{message}
								</p>
							))}
						</div>

						<div className="grid gap-2">
							<label
								htmlFor="bank-account-number"
								className="text-sm font-medium text-foreground"
							>
								Nombor akaun
							</label>
							<Input
								id="bank-account-number"
								name="accountNumber"
								inputMode="numeric"
								autoComplete="off"
								placeholder="cth. 12047010001542"
								required
							/>
							{fieldErrors?.accountNumber?.map((message) => (
								<p key={message} className={fieldErrorClass}>
									{message}
								</p>
							))}
						</div>

						<div className="grid gap-2">
							<label
								htmlFor="bank-account-holder"
								className="text-sm font-medium text-foreground"
							>
								Nama pemegang akaun
							</label>
							<Input
								id="bank-account-holder"
								name="accountHolder"
								autoComplete="off"
								placeholder="cth. Masjid Contoh"
								required
							/>
							{fieldErrors?.accountHolder?.map((message) => (
								<p key={message} className={fieldErrorClass}>
									{message}
								</p>
							))}
						</div>

						<div className="grid gap-2">
							<label
								htmlFor="bank-account-purpose"
								className="text-sm font-medium text-foreground"
							>
								Tujuan{" "}
								<span className="font-normal text-muted-foreground">
									(pilihan)
								</span>
							</label>
							<Input
								id="bank-account-purpose"
								name="purpose"
								autoComplete="off"
								placeholder="cth. Tabung pembangunan"
							/>
							{fieldErrors?.purpose?.map((message) => (
								<p key={message} className={fieldErrorClass}>
									{message}
								</p>
							))}
						</div>

						<div className="grid gap-2">
							<label
								htmlFor="bank-account-evidence-url"
								className="text-sm font-medium text-foreground"
							>
								Pautan bukti
							</label>
							<Input
								id="bank-account-evidence-url"
								name="evidenceUrl"
								type="url"
								autoComplete="off"
								placeholder="https://"
							/>
							<p className="text-xs text-muted-foreground">
								Pautan ke laman web atau media sosial rasmi institusi, atau
								gambar papan derma rasmi.
							</p>
							{fieldErrors?.evidenceUrl?.map((message) => (
								<p key={message} className={fieldErrorClass}>
									{message}
								</p>
							))}
						</div>

						<div className="grid gap-2">
							<label
								htmlFor="bank-account-evidence-image"
								className="text-sm font-medium text-foreground"
							>
								Gambar bukti{" "}
								<span className="font-normal text-muted-foreground">
									(pilihan)
								</span>
							</label>
							<Input
								id="bank-account-evidence-image"
								name="evidenceImage"
								type="file"
								accept="image/*"
								className="cursor-pointer"
							/>
							{fieldErrors?.evidenceImage?.map((message) => (
								<p key={message} className={fieldErrorClass}>
									{message}
								</p>
							))}
						</div>

						<input
							type="text"
							name="website"
							tabIndex={-1}
							autoComplete="off"
							aria-hidden
							className="hidden"
						/>

						{state.status === "error" && !fieldErrors && (
							<p className="text-sm text-destructive">{state.message}</p>
						)}

						<DialogFooter>
							<Button
								type="button"
								variant="outline"
								onClick={() => handleOpenChange(false)}
							>
								Batal
							</Button>
							<Button type="submit" disabled={pending || !selectedBank}>
								{pending && (
									<Loader2 className="size-4 animate-spin" aria-hidden />
								)}
								Hantar
							</Button>
						</DialogFooter>
					</form>
				</DialogContent>
			</Dialog>
		</section>
	);
}
