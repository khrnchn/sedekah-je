"use client";

import { AnimatePresence, motion } from "framer-motion";
import dynamic from "next/dynamic";

import { Skeleton } from "@/components/ui/skeleton";
import type { MapLocationProps } from "./map";

interface CollapsibleCustomMapProps extends MapLocationProps {
	isVisible: boolean;
}

const LeafletMap = dynamic(() => import("@/components/map/map"), {
	ssr: false,
	loading: () => (
		<Skeleton className="flex h-full items-center justify-center rounded-xl text-sm text-muted-foreground">
			Peta sedang dimuatkan...
		</Skeleton>
	),
});

const CollapsibleCustomMap = ({
	isVisible,
	...props
}: CollapsibleCustomMapProps) => {
	return (
		<AnimatePresence initial={false}>
			{isVisible && (
				<motion.div
					className="w-full overflow-hidden"
					initial={{ opacity: 0, height: 0 }}
					animate={{ opacity: 1, height: "auto" }}
					exit={{ opacity: 0, height: 0 }}
					transition={{ duration: 0.3, ease: "easeInOut" }}
				>
					<div
						className={props.marker ? "h-[280px]" : "h-[320px] lg:h-[420px]"}
					>
						<LeafletMap {...props} />
					</div>
				</motion.div>
			)}
		</AnimatePresence>
	);
};
export default CollapsibleCustomMap;
