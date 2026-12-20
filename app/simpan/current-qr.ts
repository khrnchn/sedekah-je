import type { PublicInstitution } from "@/lib/queries/public-institution";
export type SavedQrData = Pick<
	PublicInstitution,
	| "id"
	| "name"
	| "slug"
	| "city"
	| "state"
	| "qrImage"
	| "qrContent"
	| "supportedPayment"
	| "category"
>;

export async function currentQr(
	id: number,
	signal: AbortSignal,
	request: (url: string, init: RequestInit) => Promise<Response> = fetch,
) {
	const response = await request("/api/institutions/qr?id=" + id, {
		cache: "no-store",
		signal,
	});
	if (!response.ok) throw new Error();
	const row: SavedQrData = await response.json();
	if (row.id !== id || !(row.qrContent || row.qrImage)) throw new Error();
	return row;
}
