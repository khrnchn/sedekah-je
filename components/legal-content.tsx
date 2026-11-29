import Link from "next/link";
import PageHeader from "@/components/layout/page-header";

type LegalContentProps = {
	showTitle?: boolean;
};

export function LegalContent({ showTitle = true }: LegalContentProps) {
	return (
		<main className="mx-auto w-full max-w-7xl px-4 pb-12 pt-5 sm:px-6 sm:pt-8 lg:px-8 lg:pb-16">
			{showTitle && (
				<PageHeader
					title="Privasi & Terma"
					description="Dikemas kini: 30 November 2026"
					className="mb-8"
				/>
			)}

			<div className="max-w-3xl space-y-8 text-sm leading-7 text-foreground/90 sm:text-base [&_h2]:text-lg [&_h2]:font-bold [&_h2]:tracking-[-0.015em] [&_h2]:text-foreground [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
				<section className="space-y-2">
					<h2>Dasar Privasi</h2>
					<p>
						sedekah.je mengumpul data yang terhad untuk menjalankan
						perkhidmatan, menyemak QR yang dihantar dan melindungi platform.
						Kami mematuhi Akta Perlindungan Data Peribadi 2010 (PDPA).
					</p>
					<p>Data yang kami proses:</p>
					<ul>
						<li>
							Akaun: nama, e-mel dan gambar profil daripada log masuk Google.
						</li>
						<li>
							Sumbangan: imej QR, butiran institusi, lokasi institusi dan
							catatan yang anda hantar.
						</li>
						<li>
							Teknikal: log pelayan dan maklumat pelayar seperti alamat IP.
						</li>
					</ul>
				</section>

				<section className="space-y-2">
					<h2>Apa yang dipaparkan secara umum</h2>
					<p>
						Institusi yang diluluskan, termasuk imej QR dan lokasinya,
						dipaparkan kepada semua. Carta Penghantar QR memaparkan nama
						pertama, huruf awal nama akhir dan gambar profil anda bersama
						bilangan QR yang diluluskan. E-mel anda tidak pernah dipaparkan.
					</p>
				</section>

				<section className="space-y-2">
					<h2>Pihak ketiga</h2>
					<p>
						Kami tidak menjual data peribadi. Data dikongsi hanya dengan
						perkhidmatan yang diperlukan untuk menjalankan sedekah.je:
					</p>
					<ul>
						<li>Google: log masuk akaun.</li>
						<li>Cloudflare R2: penyimpanan imej QR.</li>
						<li>
							Google Gemini: membantu admin menyemak imej QR dan butiran
							institusi yang dihantar.
						</li>
						<li>
							Telegram: menghantar butiran penghantaran kepada admin untuk
							semakan.
						</li>
						<li>
							OpenStreetMap (Nominatim) dan Google Maps: menukar lokasi
							institusi kepada alamat.
						</li>
						<li>MailerSend: e-mel pemberitahuan apabila QR anda diluluskan.</li>
						<li>Umami: analitik trafik tanpa kuki pengiklanan.</li>
					</ul>
				</section>

				<section className="space-y-2">
					<h2>Hak anda</h2>
					<p>
						Anda boleh meminta salinan data anda, membetulkannya, atau memadam
						akaun anda dengan menghubungi{" "}
						<Link href="mailto:ask@sedekah.je" className="text-primary">
							ask@sedekah.je
						</Link>
						. Data akaun disimpan selagi akaun anda aktif. Institusi yang telah
						diluluskan kekal dipaparkan kerana ia milik komuniti.
					</p>
				</section>

				<section className="space-y-2">
					<h2>Terma Perkhidmatan</h2>
					<p>
						Dengan menggunakan sedekah.je, anda bersetuju untuk menggunakannya
						secara sah dan tidak menyalahguna, mengganggu atau cuba mengakses
						platform tanpa kebenaran.
					</p>
					<p>
						Kandungan yang anda hantar, termasuk kod QR dan butiran institusi,
						mestilah tepat setakat pengetahuan anda. Kami boleh menyemak,
						mengemas kini atau membuang penghantaran mengikut budi bicara kami.
					</p>
					<p>
						Kod QR disenaraikan oleh komuniti. Sentiasa semak nama penerima
						dalam aplikasi bank anda sebelum membayar. Perkhidmatan ini
						disediakan &quot;seadanya&quot; tanpa jaminan, dan setakat yang
						dibenarkan oleh undang-undang, sedekah.je tidak bertanggungjawab
						atas kerugian tidak langsung akibat penggunaannya.
					</p>
					<p>
						Terma ini boleh dikemas kini dari semasa ke semasa. Penggunaan
						berterusan selepas perubahan bermakna anda menerima terma yang
						dikemas kini.
					</p>
				</section>

				<section className="space-y-2">
					<h2>Hubungi kami</h2>
					<p>
						Untuk soalan undang-undang, privasi atau pematuhan, hubungi{" "}
						<Link href="mailto:ask@sedekah.je" className="text-primary">
							ask@sedekah.je
						</Link>
						.
					</p>
				</section>
			</div>
		</main>
	);
}
