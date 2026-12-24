import type { Institution } from "@/db/institutions";
import { normalizeInstitutionCategory } from "@/lib/institution-categories";
import { authorizePartnerSubmission } from "./submission-auth";

type Submission = Pick<
	Institution,
	"id" | "status" | "reviewedAt" | "category" | "slug"
>;

export function createSubmissionStatusHandler(dependencies: {
	authenticate: Parameters<typeof authorizePartnerSubmission>[1];
	consume: Parameters<typeof authorizePartnerSubmission>[2];
	load: (id: number, partnerId: string) => Promise<Submission | undefined>;
}) {
	return async function getSubmission(
		request: Request,
		{ params }: { params: Promise<{ id: string }> },
	) {
		const headers = { "Cache-Control": "no-store" };
		const error = (
			message: string,
			status: number,
			extra?: Record<string, string>,
		) =>
			Response.json(
				{ error: message },
				{ status, headers: { ...headers, ...extra } },
			);
		try {
			const credential = await authorizePartnerSubmission(
				request.headers.get("authorization"),
				dependencies.authenticate,
				dependencies.consume,
			);
			if (credential.status === 401)
				return error("Invalid credential", 401, {
					"WWW-Authenticate": "Bearer",
				});
			if (credential.status === 403) return error("Insufficient scope", 403);
			if (credential.status === 429)
				return error("Status rate limit exceeded", 429, {
					"Retry-After": "3600",
				});

			const { id } = await params;
			const submission =
				/^[1-9]\d{0,9}$/.test(id) && Number(id) <= 2147483647
					? await dependencies.load(Number(id), credential.partnerId)
					: undefined;
			if (!submission) return error("Submission not found", 404);

			return Response.json(
				{
					id: submission.id,
					status: submission.status,
					reviewedAt: submission.reviewedAt,
					...(submission.status === "approved" && {
						url: `https://sedekah.je/${normalizeInstitutionCategory(submission.category)}/${submission.slug}`,
					}),
				},
				{ headers },
			);
		} catch {
			return error("Submission status temporarily unavailable", 503);
		}
	};
}
