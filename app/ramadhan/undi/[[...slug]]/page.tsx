import { notFound } from "next/navigation";
import { cache } from "react";
import { UserLayout } from "@/components/layout/user-layout";
import { capitalizeWords } from "@/lib/utils";
import { refreshBoard } from "../actions";
import Ballot from "../ballot";
type Props = {
	params: Promise<{ slug?: string[] }>;
	searchParams: Promise<{ undi?: string }>;
};
const load = cache(refreshBoard);
async function resolve({ params }: Pick<Props, "params">) {
	const { slug } = await params;
	const data = await load();
	const focus = slug && data.rows.find((m) => m.slug === slug[0]);
	if (slug && (!focus || slug.length !== 1)) notFound();
	return { data, focus };
}
export async function generateMetadata(props: Props) {
	const { focus } = await resolve(props);
	const title = focus
		? `Undi ${capitalizeWords(focus.name)} · Ramadan 2027`
		: "30 Masjid, Pilihan Anda · Ramadan 2027";
	const path = "/ramadhan/undi" + (focus ? "/" + focus.slug : "");
	const description =
		"Undi sampai 3 masjid untuk 30 Hari 30 QR Ramadan 2027. Undian buka sampai 7 Februari, 6 petang.";
	const images = [
		{
			url: `https://sedekah.je/api/og/undi/${focus ? focus.slug + "?v=2" : "_?v=3"}`,
			width: 1200,
			height: 630,
			alt: title,
		},
	];
	return {
		title,
		description,
		alternates: { canonical: path },
		openGraph: {
			type: "website",
			url: "https://sedekah.je" + path,
			siteName: "Sedekah Je",
			title,
			description,
			images,
		},
		twitter: {
			card: "summary_large_image",
			site: "@asdfghjkhairin",
			creator: "@asdfghjkhairin",
			title,
			description,
			images,
		},
	};
}
export default async function Page(props: Props) {
	const { data, focus } = await resolve(props);
	const { undi } = await props.searchParams;
	return (
		<UserLayout
			title={
				focus
					? `Undi ${capitalizeWords(focus.name)}`
					: "30 Masjid, Pilihan Anda"
			}
			description="Undi sampai 3 masjid untuk 30 Hari 30 QR. Masjid kecil pun ada peluang, sebab 20 tempat dipilih ikut giliran negeri."
		>
			<Ballot initial={data} focusId={focus?.id} confirm={undi === "1"} />
		</UserLayout>
	);
}
