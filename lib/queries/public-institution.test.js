import { describe, expect, test } from "bun:test";
import {
	toPublicInstitution,
	toPublicInstitutionDetails,
} from "./public-institution";

const publicInstitution = {
	id: 1,
	name: "Masjid Contoh",
	slug: "masjid-contoh",
	description: "Penerangan awam",
	category: "masjid",
	state: "Johor",
	city: "Johor Bahru",
	qrImage: "https://example.com/qr.png",
	qrContent: "public-payment-payload",
	supportedPayment: ["duitnow"],
	coords: [1.5, 103.7],
};

const privateWorkflowFields = {
	contributorId: "private-contributor-id",
	claimable: true,
	contributorEmail: "private@example.com",
	contributorRemarks: "private remarks",
	partnerId: "private-partner-id",
	reviewedBy: "private-reviewer-id",
	reviewedAt: new Date("2026-03-14T02:00:00Z"),
	adminNotes: "private notes",
	sourceUrl: "https://private.example.com/evidence",
	reviewMetadata: { private: true },
};

describe("public institution serialization", () => {
	test("drops workflow and contributor fields from list responses", () => {
		expect(
			toPublicInstitution({
				...publicInstitution,
				...privateWorkflowFields,
			}),
		).toEqual(publicInstitution);
	});

	test("allows only intentional detail fields in detail responses", () => {
		const publicDetails = {
			...publicInstitution,
			address: "Alamat awam",
			socialMedia: { website: "https://example.com" },
			isVerified: true,
			bankAccounts: [],
		};

		expect(
			toPublicInstitutionDetails({
				...publicDetails,
				...privateWorkflowFields,
			}),
		).toEqual({ ...publicDetails, approvedMonth: "2026-03" });
	});

	test("keeps only public bank account fields", () => {
		const bankAccount = {
			id: 1,
			bankId: "bank-islam",
			bankName: "Bank Islam",
			accountNumber: "0012",
			accountHolder: "Masjid",
			purpose: null,
			sourceUrl: "https://x",
			submittedBy: "u1",
			evidenceUrl: "https://private.example.com",
			evidenceImage: "https://r2.example.com/photo.jpg",
			adminNotes: "n",
			status: "approved",
		};

		expect(
			toPublicInstitutionDetails({
				...publicInstitution,
				address: null,
				socialMedia: null,
				isVerified: false,
				bankAccounts: [bankAccount],
			}).bankAccounts,
		).toEqual([
			{
				id: 1,
				bankId: "bank-islam",
				bankName: "Bank Islam",
				accountNumber: "0012",
				accountHolder: "Masjid",
				purpose: null,
				sourceUrl: "https://x",
			},
		]);
	});

	test("drops bank account sources that are not web links", () => {
		const [account] = toPublicInstitutionDetails({
			...publicInstitution,
			address: null,
			socialMedia: null,
			isVerified: false,
			bankAccounts: [
				{
					id: 1,
					bankId: "bank-islam",
					bankName: "Bank Islam",
					accountNumber: "0012",
					accountHolder: "Masjid",
					purpose: null,
					sourceUrl: "javascript:alert(1)",
				},
			],
		}).bankAccounts;

		expect(account.sourceUrl).toBeNull();
	});
});
