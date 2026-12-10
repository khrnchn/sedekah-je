"use client";

import { useTheme } from "next-themes";
import { Toaster as Sonner } from "sonner";
import styles from "./sonner.module.css";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = (props: ToasterProps) => {
	const { resolvedTheme } = useTheme();
	const theme =
		resolvedTheme === "light" || resolvedTheme === "dark"
			? resolvedTheme
			: "system";

	return (
		<Sonner
			theme={theme}
			className={styles.toaster}
			toastOptions={{
				classNames: {
					toast: "group toast shadow-lg",
					actionButton:
						"group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
					cancelButton:
						"group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",
				},
			}}
			{...props}
		/>
	);
};

export { Toaster };
