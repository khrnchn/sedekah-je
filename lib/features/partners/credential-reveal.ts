export type CredentialResult = { message: string; token?: string };

export function createCredentialFormAction(
	change: (form: FormData) => Promise<CredentialResult>,
	reveal: (token: string | null) => void,
	showMessage: (message: string) => void,
) {
	return async (form: FormData) => {
		reveal(null);
		showMessage("");
		try {
			const { message, token } = await change(form);
			reveal(token ?? null);
			showMessage(message);
		} catch {
			showMessage(
				"The credential could not be changed. Refresh and check its status.",
			);
		}
	};
}
