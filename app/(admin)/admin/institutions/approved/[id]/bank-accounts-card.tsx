import { Landmark } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getBank } from "@/lib/banks";
import type { getInstitutionBankAccountsForAdmin } from "../../../bank-accounts/_lib/queries";

type Props = {
	accounts: Awaited<ReturnType<typeof getInstitutionBankAccountsForAdmin>>;
};

const statusDisplay = {
	approved: { label: "Approved", variant: "success" },
	pending: { label: "Pending", variant: "secondary" },
	rejected: { label: "Rejected", variant: "destructive" },
} as const;

export default function BankAccountsCard({ accounts }: Props) {
	return (
		<Card>
			<CardHeader className="p-5 pb-4">
				<CardTitle className="flex items-center gap-2 text-base font-semibold">
					<Landmark className="h-4 w-4 text-muted-foreground" aria-hidden />
					Bank accounts
				</CardTitle>
			</CardHeader>
			<CardContent className="p-5 pt-0">
				{accounts.length === 0 ? (
					<p className="text-sm text-muted-foreground">No bank accounts yet</p>
				) : (
					<ul className="divide-y">
						{accounts.map((account) => {
							const { label, variant } = statusDisplay[account.status];

							return (
								<li
									key={account.id}
									className="space-y-1 py-3 text-sm [overflow-wrap:anywhere] first:pt-0 last:pb-0"
								>
									<div className="flex items-start justify-between gap-3">
										<p className="min-w-0 font-medium">
											{getBank(account.bankId)?.name ?? account.bankId}
										</p>
										<Badge variant={variant} className="shrink-0">
											{label}
										</Badge>
									</div>
									<p className="font-mono tabular-nums">
										{account.accountNumber}
									</p>
									<p className="text-muted-foreground">
										{account.accountHolder}
									</p>
									{account.purpose && (
										<p className="text-muted-foreground">{account.purpose}</p>
									)}
								</li>
							);
						})}
					</ul>
				)}
			</CardContent>
		</Card>
	);
}
