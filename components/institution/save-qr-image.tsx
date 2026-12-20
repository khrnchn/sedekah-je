"use client";

import { ImageDown } from "lucide-react";
import {
	type RefObject,
	type ReactNode,
	useEffect,
	useState,
	useSyncExternalStore,
} from "react";
import { toast } from "sonner";
import type { PaymentOption } from "@/app/types/institutions";
import { Button } from "@/components/ui/button";
import {
	canSaveImages,
	qrFile,
	shareImages,
	supportsImageSharing,
} from "@/lib/qr-export";

type Props = {
	qrRef: RefObject<HTMLElement | null>;
	name: string;
	slug: string;
	qrContent?: string | null;
	qrImage?: string | null;
	supportedPayment?: PaymentOption[] | null;
	className: string;
	primary?: boolean;
	children?: ReactNode;
};

const subscribe = () => () => {};
export function SaveQrImage(props: Props) {
	const supported = useSyncExternalStore(
		subscribe,
		supportsImageSharing,
		() => false,
	);
	if (!supported) return props.children ?? null;
	// Never keep the previous recipient's file when changing institutions.
	const { slug, name, qrContent, qrImage, supportedPayment } = props;
	return (
		<PreparedImage
			key={JSON.stringify([
				slug,
				name,
				qrContent,
				qrImage,
				supportedPayment?.[0],
			])}
			{...props}
		/>
	);
}

function PreparedImage({
	qrRef,
	name,
	slug,
	qrImage,
	supportedPayment,
	className,
	primary,
	children,
}: Props) {
	const [file, setFile] = useState<File | null | undefined>(null);
	const [busy, setBusy] = useState(false);
	const payment = supportedPayment?.[0];
	useEffect(() => {
		let active = true;
		// Prepare before the tap so the share sheet opens with user activation intact.
		async function prepare() {
			try {
				const image = await qrFile(
					{
						svg: qrRef.current?.querySelector("svg"),
						qrImage: qrImage ?? undefined,
						name,
						supportedPayment: payment ? [payment] : undefined,
					},
					slug,
				);
				if (active) setFile(canSaveImages([image]) ? image : undefined);
			} catch {
				if (active) setFile(undefined);
			}
		}
		void prepare();
		return () => {
			active = false;
		};
	}, [name, slug, qrImage, payment, qrRef]);
	if (file === undefined) return children ?? null;
	async function save(image: File) {
		setBusy(true);
		if (!(await shareImages([image]))) {
			setFile(undefined);
			toast.error(
				children ? "Pilih Muat turun." : "Gagal membuka menu perkongsian.",
			);
		}
		setBusy(false);
	}
	return (
		<Button
			type="button"
			variant={primary ? "default" : "outline"}
			disabled={busy || !file}
			onClick={() => file && void save(file)}
			className={className}
		>
			<ImageDown className={primary ? "size-5" : "size-4"} aria-hidden />
			Simpan imej
		</Button>
	);
}
