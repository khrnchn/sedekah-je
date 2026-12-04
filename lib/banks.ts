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
	},
	{
		id: "alliance-bank",
		name: "Alliance Bank",
		category: "commercial",
		aliases: [],
		active: true,
	},
	{
		id: "ambank",
		name: "AmBank",
		category: "commercial",
		aliases: [],
		active: true,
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
	},
	{
		id: "bnp-paribas",
		name: "BNP Paribas",
		category: "commercial",
		aliases: [],
		active: false,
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
	},
	{
		id: "citibank",
		name: "Citibank",
		category: "commercial",
		aliases: [],
		active: true,
	},
	{
		id: "deutsche-bank",
		name: "Deutsche Bank",
		category: "commercial",
		aliases: [],
		active: false,
	},
	{
		id: "hong-leong-bank",
		name: "Hong Leong Bank",
		category: "commercial",
		aliases: ["HLB"],
		active: true,
	},
	{
		id: "hsbc-bank",
		name: "HSBC Bank",
		category: "commercial",
		aliases: [],
		active: true,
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
	},
	{
		id: "public-bank",
		name: "Public Bank",
		category: "commercial",
		aliases: ["PBB"],
		active: true,
	},
	{
		id: "rhb-bank",
		name: "RHB Bank",
		category: "commercial",
		aliases: [],
		active: true,
	},
	{
		id: "standard-chartered",
		name: "Standard Chartered",
		category: "commercial",
		aliases: [],
		active: true,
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
	},
	{
		id: "affin-islamic",
		name: "Affin Islamic",
		category: "islamic",
		aliases: [],
		active: true,
	},
	{
		id: "alliance-islamic",
		name: "Alliance Islamic",
		category: "islamic",
		aliases: [],
		active: true,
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
	},
	{
		id: "bank-islam",
		name: "Bank Islam",
		category: "islamic",
		aliases: [],
		active: true,
	},
	{
		id: "bank-muamalat",
		name: "Bank Muamalat",
		category: "islamic",
		aliases: [],
		active: true,
	},
	{
		id: "cimb-islamic",
		name: "CIMB Islamic",
		category: "islamic",
		aliases: [],
		active: true,
	},
	{
		id: "hong-leong-islamic",
		name: "Hong Leong Islamic",
		category: "islamic",
		aliases: [],
		active: true,
	},
	{
		id: "hsbc-amanah",
		name: "HSBC Amanah",
		category: "islamic",
		aliases: [],
		active: true,
	},
	{
		id: "maybank-islamic",
		name: "Maybank Islamic",
		category: "islamic",
		aliases: ["Malayan Banking", "MBB"],
		active: true,
	},
	{
		id: "mbsb-bank",
		name: "MBSB Bank",
		category: "islamic",
		aliases: [],
		active: true,
	},
	{
		id: "kuwait-finance-house",
		name: "Kuwait Finance House",
		category: "islamic",
		aliases: [],
		active: false,
	},
	{
		id: "ocbc-al-amin",
		name: "OCBC Al-Amin",
		category: "islamic",
		aliases: [],
		active: true,
	},
	{
		id: "public-islamic-bank",
		name: "Public Islamic Bank",
		category: "islamic",
		aliases: [],
		active: true,
	},
	{
		id: "rhb-islamic",
		name: "RHB Islamic",
		category: "islamic",
		aliases: [],
		active: true,
	},
	{
		id: "standard-chartered-saadiq",
		name: "Standard Chartered Saadiq",
		category: "islamic",
		aliases: [],
		active: true,
	},
	{
		id: "aeon-bank",
		name: "AEON Bank",
		category: "digital",
		aliases: [],
		active: true,
	},
	{
		id: "boost-bank",
		name: "Boost Bank",
		category: "digital",
		aliases: [],
		active: true,
	},
	{
		id: "gxbank",
		name: "GXBank",
		category: "digital",
		aliases: [],
		active: true,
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
	},
	{
		id: "agrobank",
		name: "Agrobank",
		category: "development",
		aliases: ["Bank Pertanian"],
		active: true,
	},
	{
		id: "bank-rakyat",
		name: "Bank Rakyat",
		category: "development",
		aliases: ["Bank Kerjasama Rakyat"],
		active: true,
	},
	{
		id: "bsn",
		name: "Bank Simpanan Nasional (BSN)",
		category: "development",
		aliases: ["BSN", "Bank Simpanan Nasional"],
		active: true,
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
