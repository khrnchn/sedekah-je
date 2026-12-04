import { notFound } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import SedekahjeLogo from "@/components/sedekahje-logo";
import { getInstitutionBySlug } from "@/lib/queries/institutions";

async function QRSlug(props: { params: Promise<{ slug: string }> }) {
	const params = await props.params;
	const selected = await getInstitutionBySlug(params.slug);

	if (!selected || (!selected.qrContent && !selected.qrImage)) notFound();
	const type = selected.supportedPayment?.[0] ?? "duitnow";

	const map = {
		duitnow: {
			color: "#ED2C66",
			bgColor: "bg-[#ED2C66]",
			logo: "/icons/duitnow.png",
		},
		boost: {
			color: "#EE2E24",
			bgColor: "bg-[#EE2E24]",
			logo: "/icons/boost.png",
		},
		tng: {
			color: "#015ABF",
			bgColor: "bg-[#015ABF]",
			logo: "/icons/square-tng.png",
		},
		toyyibpay: {
			color: "#00847F",
			bgColor: "bg-[#00847F]",
			logo: "/icons/toyyibpay-wordmark.png",
		},
	};

	return (
		<div className="flex h-screen w-full flex-col items-center justify-center">
			<div className="mb-4 flex flex-col items-center justify-center space-y-2">
				<SedekahjeLogo width="80" height="80" />

				<p className="text-sm font-bold">SedekahJe</p>
			</div>
			{selected.qrContent ? (
				<div className="aspect-square w-full max-w-[350px]">
					<div
						className={`relative flex h-full w-full items-center justify-center rounded-2xl ${map[type].bgColor}`}
					>
						<div className="absolute top-0 mt-2 rounded-full bg-white p-2">
							{/* oxlint-disable-next-line nextjs/no-img-element -- Tiny static wallet logo; image optimization adds nothing. */}
							<img
								src={map[type].logo}
								className={`size-10 rounded-full object-contain p-1 ${map[type].bgColor}`}
								alt=""
							/>
						</div>
						<div className="overflow-clip rounded-xl bg-white p-4">
							<QRCodeSVG
								value={selected.qrContent}
								size={250}
								fgColor={map[type].color}
							/>
						</div>
					</div>
				</div>
			) : (
				// oxlint-disable-next-line nextjs/no-img-element -- Uploaded QR shown unoptimized so it stays scannable.
				<img
					src={selected.qrImage ?? undefined}
					alt={`Kod QR ${selected.name}`}
					className="max-h-[60dvh] w-full max-w-[350px] object-contain"
				/>
			)}
			<div className="mt-4 w-full max-w-[500px] text-center">
				<p className="font-bold">{selected.name}</p>
			</div>
		</div>
	);
}

export default QRSlug;
