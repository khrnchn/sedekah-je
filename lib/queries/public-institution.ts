import type {
	categories as categoryOptions,
	states as stateOptions,
	supportedPayments,
} from "@/lib/institution-constants";

type Category = (typeof categoryOptions)[number];
type State = (typeof stateOptions)[number];
type SupportedPayment = (typeof supportedPayments)[number];

export type PublicInstitution = {
	id: number;
	name: string;
	slug: string;
	description: string | null;
	category: Category;
	state: State;
	city: string;
	qrImage: string | null;
	qrContent: string | null;
	supportedPayment: SupportedPayment[] | null;
	coords: [number, number] | null;
};

export type PublicBankAccount = {
	id: number;
	bankId: string;
	bankName: string;
	accountNumber: string;
	accountHolder: string;
	purpose: string | null;
	sourceUrl: string | null;
};

export type PublicInstitutionDetails = PublicInstitution & {
	address: string | null;
	socialMedia: {
		facebook?: string;
		instagram?: string;
		website?: string;
	} | null;
	isVerified: boolean;
	// Month only ("2026-03"): enough to show freshness without exposing review timestamps.
	approvedMonth: string | null;
	bankAccounts: PublicBankAccount[];
};

/** Keep anonymous responses on an explicit allowlist even if a query gains fields. */
export function toPublicInstitution<T extends PublicInstitution>(
	institution: T,
): PublicInstitution {
	return {
		id: institution.id,
		name: institution.name,
		slug: institution.slug,
		description: institution.description,
		category: institution.category,
		state: institution.state,
		city: institution.city,
		qrImage: institution.qrImage,
		qrContent: institution.qrContent,
		supportedPayment: institution.supportedPayment,
		coords: institution.coords,
	};
}

/** Public detail pages add only fields intentionally shown by those experiences. */
export function toPublicInstitutionDetails<
	T extends Omit<PublicInstitutionDetails, "approvedMonth"> & {
		reviewedAt?: Date | null;
	},
>(institution: T): PublicInstitutionDetails {
	return {
		...toPublicInstitution(institution),
		address: institution.address,
		socialMedia: institution.socialMedia,
		isVerified: institution.isVerified,
		approvedMonth: institution.reviewedAt?.toISOString().slice(0, 7) ?? null,
		bankAccounts: institution.bankAccounts.map((account) => ({
			id: account.id,
			bankId: account.bankId,
			bankName: account.bankName,
			accountNumber: account.accountNumber,
			accountHolder: account.accountHolder,
			purpose: account.purpose,
			// Only web links are rendered as clickable sources.
			sourceUrl:
				URL.canParse(account.sourceUrl ?? "") &&
				/^https?:\/\//i.test(account.sourceUrl ?? "")
					? account.sourceUrl
					: null,
		})),
	};
}
