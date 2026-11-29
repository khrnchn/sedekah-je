import type React from "react";
import { type ComponentProps, type ForwardedRef, forwardRef } from "react";
import { cn } from "@/lib/utils";

type Props = ComponentProps<"section"> & {
	children: React.ReactNode;
};

/** Page container; its gutters match the header so page edges line up with the logo. */
const PageSection = forwardRef(
	(props: Props, ref: ForwardedRef<HTMLElement | null>) => {
		const { className, ...rest } = props;

		return (
			<section
				ref={ref}
				className={cn(
					"mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 pb-12 pt-5 sm:px-6 sm:pt-8 lg:px-8 lg:pb-16",
					className,
				)}
				{...rest}
			/>
		);
	},
);

PageSection.displayName = "PageSection";

export default PageSection;
