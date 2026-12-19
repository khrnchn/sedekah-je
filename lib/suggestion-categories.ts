export const categories = [
	"feature",
	"improvement",
	"bug",
	"design",
	"other",
] as const;
export type SuggestionCategory = (typeof categories)[number];
export const categoryLabels: Record<SuggestionCategory, string> = {
	feature: "Cadangan Ciri",
	improvement: "Penambahbaikan",
	bug: "Laporan Masalah",
	design: "Reka Bentuk",
	other: "Lain-lain",
};
export function isSuggestionCategory(
	value: unknown,
): value is SuggestionCategory {
	return categories.some((category) => category === value);
}
