import { notFound } from "next/navigation";
import { cache } from "react";
import { UserLayout } from "@/components/layout/user-layout";
import { capitalizeWords } from "@/lib/utils";
import { refreshBoard } from "../actions";
import Ballot from "../ballot";
type Props = { params: Promise<{ slug?: string[] }> };
const load = cache(refreshBoard);
async function resolve({ params }: Props) {
	const { slug } = await params;
	const data = await load();
	const focus = slug && data.rows.find((m) => m.slug === slug[0]);
	if (slug && (!focus || slug.length !== 1)) notFound();
	return { data, focus };
}
export async function generateMetadata(props: Props) {
	const { focus } = await resolve(props);
	const title = focus
		? `Undi ${focus.name} · Ramadan 2027`
		: "30 Masjid, Pilihan Anda · Ramadan 2027";
	const path = "/ramadhan/undi" + (focus ? "/" + focus.slug : "");
	return {
		title,
		alternates: { canonical: path },
		openGraph: {
			title,
			images: ["https://sedekah.je/api/og/undi/" + (focus?.slug ?? "_")],
		},
	};
}
export default async function Page(props: Props) {
	const { data, focus } = await resolve(props);
	return (
		<UserLayout
			title={
				focus
					? `Undi ${capitalizeWords(focus.name)}`
					: "30 Masjid, Pilihan Anda"
			}
			description="Undi masjid untuk kempen 30 Hari 30 QR. Setiap hari Ramadan 2027, QR sebuah masjid akan ditampilkan untuk sedekah ramai."
		>
			<Ballot initial={data} focusId={focus?.id} />
		</UserLayout>
	);
}
