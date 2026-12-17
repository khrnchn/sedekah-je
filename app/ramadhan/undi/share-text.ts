export function votingShareText(
	name: string,
	platform: string,
	voted: boolean,
	closed: boolean,
) {
	const message = closed
		? "Tengok keputusan undian masjid untuk 30 Hari 30 QR Ramadan 2027"
		: `${voted ? "Saya dah undi" : "Jom undi"} ${name} untuk 30 Hari 30 QR Ramadan 2027!\n\n${voted ? "Jom undi sekali." : "Ajak keluarga sekali."} 9 masjid teratas dapat 10 malam terakhir, 20 lagi dipilih ikut giliran negeri.\n\nUndian buka sampai 7 Februari, 6 petang`;
	// WhatsApp's web redirect replaces these emoji with U+FFFD.
	return platform === "whatsapp" ? message : `🕌 ${message} 👇`;
}
