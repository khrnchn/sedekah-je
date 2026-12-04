export const bankCategories = [
	"commercial",
	"islamic",
	"digital",
	"development",
] as const;

export type BankCategory = (typeof bankCategories)[number];

export type Bank = {
	id: string;
	name: string;
	category: BankCategory;
	aliases: readonly string[];
	active: boolean;
	/**
	 * Served from public/banks, taken from the V1_SQU set of
	 * github.com/SnorSnor9998/Payment-Icon. Islamic arms reuse their parent's mark.
	 */
	logo?: string;
};

// Inactive means "confirm operational status before enabling". These are
// wholesale, foreign, or restricted institutions that may not offer
// institutional donation accounts.
export const banks = [
	{
		id: "affin-bank",
		name: "Affin Bank",
		category: "commercial",
		aliases: [],
		active: true,
		logo: "/banks/affin-bank.svg",
	},
	{
		id: "alliance-bank",
		name: "Alliance Bank",
		category: "commercial",
		aliases: [],
		active: true,
		logo: "/banks/alliance-bank.svg",
	},
	{
		id: "ambank",
		name: "AmBank",
		category: "commercial",
		aliases: [],
		active: true,
		logo: "/banks/ambank.svg",
	},
	{
		id: "bangkok-bank",
		name: "Bangkok Bank",
		category: "commercial",
		aliases: [],
		active: true,
	},
	{
		id: "bank-of-america",
		name: "Bank of America",
		category: "commercial",
		aliases: [],
		active: false,
	},
	{
		id: "bank-of-china",
		name: "Bank of China",
		category: "commercial",
		aliases: [],
		active: true,
		logo: "/banks/bank-of-china.svg",
	},
	{
		id: "bnp-paribas",
		name: "BNP Paribas",
		category: "commercial",
		aliases: [],
		active: false,
		logo: "/banks/bnp-paribas.svg",
	},
	{
		id: "china-construction-bank",
		name: "China Construction Bank",
		category: "commercial",
		aliases: [],
		active: false,
	},
	{
		id: "cimb-bank",
		name: "CIMB Bank",
		category: "commercial",
		aliases: [],
		active: true,
		logo: "/banks/cimb-bank.svg",
	},
	{
		id: "citibank",
		name: "Citibank",
		category: "commercial",
		aliases: [],
		active: true,
		logo: "/banks/citibank.svg",
	},
	{
		id: "deutsche-bank",
		name: "Deutsche Bank",
		category: "commercial",
		aliases: [],
		active: false,
		logo: "/banks/deutsche-bank.svg",
	},
	{
		id: "hong-leong-bank",
		name: "Hong Leong Bank",
		category: "commercial",
		aliases: ["HLB"],
		active: true,
		logo: "/banks/hong-leong-bank.svg",
	},
	{
		id: "hsbc-bank",
		name: "HSBC Bank",
		category: "commercial",
		aliases: [],
		active: true,
		logo: "/banks/hsbc-bank.svg",
	},
	{
		id: "icbc",
		name: "ICBC",
		category: "commercial",
		aliases: [],
		active: true,
	},
	{
		id: "jp-morgan-chase",
		name: "J.P. Morgan Chase",
		category: "commercial",
		aliases: [],
		active: false,
	},
	{
		id: "maybank",
		name: "Maybank",
		category: "commercial",
		aliases: ["Malayan Banking", "MBB"],
		active: true,
		logo: "/banks/maybank.svg",
	},
	{
		id: "mizuho-bank",
		name: "Mizuho Bank",
		category: "commercial",
		aliases: [],
		active: false,
	},
	{
		id: "mufg-bank",
		name: "MUFG Bank",
		category: "commercial",
		aliases: [],
		active: false,
	},
	{
		id: "ocbc-bank",
		name: "OCBC Bank",
		category: "commercial",
		aliases: [],
		active: true,
		logo: "/banks/ocbc-bank.svg",
	},
	{
		id: "public-bank",
		name: "Public Bank",
		category: "commercial",
		aliases: ["PBB"],
		active: true,
		logo: "/banks/public-bank.svg",
	},
	{
		id: "rhb-bank",
		name: "RHB Bank",
		category: "commercial",
		aliases: [],
		active: true,
		logo: "/banks/rhb-bank.svg",
	},
	{
		id: "standard-chartered",
		name: "Standard Chartered",
		category: "commercial",
		aliases: [],
		active: true,
		logo: "/banks/standard-chartered.svg",
	},
	{
		id: "smbc",
		name: "SMBC",
		category: "commercial",
		aliases: [],
		active: false,
	},
	{
		id: "uob",
		name: "UOB",
		category: "commercial",
		aliases: [],
		active: true,
		logo: "/banks/uob.svg",
	},
	{
		id: "affin-islamic",
		name: "Affin Islamic",
		category: "islamic",
		aliases: [],
		active: true,
		logo: "/banks/affin-bank.svg",
	},
	{
		id: "alliance-islamic",
		name: "Alliance Islamic",
		category: "islamic",
		aliases: [],
		active: true,
		logo: "/banks/alliance-bank.svg",
	},
	{
		id: "al-rajhi-bank",
		name: "Al Rajhi Bank",
		category: "islamic",
		aliases: [],
		active: true,
	},
	{
		id: "ambank-islamic",
		name: "AmBank Islamic",
		category: "islamic",
		aliases: [],
		active: true,
		logo: "/banks/ambank.svg",
	},
	{
		id: "bank-islam",
		name: "Bank Islam",
		category: "islamic",
		aliases: [],
		active: true,
		logo: "/banks/bank-islam.svg",
	},
	{
		id: "bank-muamalat",
		name: "Bank Muamalat",
		category: "islamic",
		aliases: [],
		active: true,
		logo: "/banks/bank-muamalat.svg",
	},
	{
		id: "cimb-islamic",
		name: "CIMB Islamic",
		category: "islamic",
		aliases: [],
		active: true,
		logo: "/banks/cimb-bank.svg",
	},
	{
		id: "hong-leong-islamic",
		name: "Hong Leong Islamic",
		category: "islamic",
		aliases: [],
		active: true,
		logo: "/banks/hong-leong-bank.svg",
	},
	{
		id: "hsbc-amanah",
		name: "HSBC Amanah",
		category: "islamic",
		aliases: [],
		active: true,
		logo: "/banks/hsbc-bank.svg",
	},
	{
		id: "maybank-islamic",
		name: "Maybank Islamic",
		category: "islamic",
		aliases: ["Malayan Banking", "MBB"],
		active: true,
		logo: "/banks/maybank.svg",
	},
	{
		id: "mbsb-bank",
		name: "MBSB Bank",
		category: "islamic",
		aliases: [],
		active: true,
		logo: "/banks/mbsb-bank.svg",
	},
	{
		id: "kuwait-finance-house",
		name: "Kuwait Finance House",
		category: "islamic",
		aliases: [],
		active: false,
		logo: "/banks/kuwait-finance-house.svg",
	},
	{
		id: "ocbc-al-amin",
		name: "OCBC Al-Amin",
		category: "islamic",
		aliases: [],
		active: true,
		logo: "/banks/ocbc-bank.svg",
	},
	{
		id: "public-islamic-bank",
		name: "Public Islamic Bank",
		category: "islamic",
		aliases: [],
		active: true,
		logo: "/banks/public-bank.svg",
	},
	{
		id: "rhb-islamic",
		name: "RHB Islamic",
		category: "islamic",
		aliases: [],
		active: true,
		logo: "/banks/rhb-bank.svg",
	},
	{
		id: "standard-chartered-saadiq",
		name: "Standard Chartered Saadiq",
		category: "islamic",
		aliases: [],
		active: true,
		logo: "/banks/standard-chartered.svg",
	},
	{
		id: "aeon-bank",
		name: "AEON Bank",
		category: "digital",
		aliases: [],
		active: true,
		logo: "/banks/aeon-bank.svg",
	},
	{
		id: "boost-bank",
		name: "Boost Bank",
		category: "digital",
		aliases: [],
		active: true,
		logo: "/banks/boost-bank.svg",
	},
	{
		id: "gxbank",
		name: "GXBank",
		category: "digital",
		aliases: [],
		active: true,
		logo: "/banks/gxbank.svg",
	},
	{
		id: "kaf-digital-bank",
		name: "KAF Digital Bank",
		category: "digital",
		aliases: [],
		active: true,
	},
	{
		id: "ryt-bank",
		name: "Ryt Bank",
		category: "digital",
		aliases: [],
		active: true,
		logo: "/banks/ryt-bank.svg",
	},
	{
		id: "agrobank",
		name: "Agrobank",
		category: "development",
		aliases: ["Bank Pertanian"],
		active: true,
		logo: "/banks/agrobank.svg",
	},
	{
		id: "bank-rakyat",
		name: "Bank Rakyat",
		category: "development",
		aliases: ["Bank Kerjasama Rakyat"],
		active: true,
		logo: "/banks/bank-rakyat.svg",
	},
	{
		id: "bsn",
		name: "Bank Simpanan Nasional (BSN)",
		category: "development",
		aliases: ["BSN", "Bank Simpanan Nasional"],
		active: true,
		logo: "/banks/bsn.svg",
	},
] as const satisfies readonly Bank[];

export type BankId = (typeof banks)[number]["id"];

export const bankIds: [BankId, ...BankId[]] = banks.map(
	(bank) => bank.id,
) as unknown as [BankId, ...BankId[]];

export function getBank(id: string): Bank | undefined {
	return banks.find((bank) => bank.id === id);
}

export const commonMosqueBankIds = [
	"bank-islam",
	"maybank-islamic",
	"maybank",
	"bank-muamalat",
	"cimb-islamic",
	"rhb-islamic",
	"bank-rakyat",
] as const;

const commonMosqueBankIdSet = new Set<string>(commonMosqueBankIds);

const commonMosqueBanks = commonMosqueBankIds
	.map((id) => getBank(id))
	.filter((bank): bank is Bank => bank !== undefined && bank.active);

export const selectableBanks: readonly Bank[] = [
	...commonMosqueBanks,
	...banks
		.filter((bank) => bank.active && !commonMosqueBankIdSet.has(bank.id))
		.toSorted((a, b) => a.name.localeCompare(b.name)),
];
