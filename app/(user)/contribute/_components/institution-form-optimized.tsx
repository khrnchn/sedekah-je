"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, ChevronDown, ChevronUp } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import posthog from "posthog-js";
import {
	lazy,
	Suspense,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import {
	extendedInstitutionFormClientSchema,
	type InstitutionFormData,
} from "@/app/(user)/contribute/_lib/validations";
import { CityTownPicker } from "@/components/institution/city-town-picker";
import { Field, FieldError, FieldLabel } from "@/components/shared/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/hooks/use-auth";
import { type DuitNowPrefill, readDuitNowPrefill } from "@/lib/duitnow-prefill";
import { STALE_SUBMISSION_MESSAGE_MS } from "@/lib/features/institution-review/submission-version-messages";
import { validateAndCompressImage } from "@/lib/image-utils";
import {
	categories as CATEGORY_OPTIONS,
	states as STATE_OPTIONS,
} from "@/lib/institution-constants";
import { cn, toTitleCase } from "@/lib/utils";
import {
	checkQrDuplicate,
	getContributionCooldown,
	type SubmitInstitutionFormState,
	submitInstitution,
} from "../_lib/submit-institution";
import { CooldownTimer } from "./cooldown-timer";
import { SubmissionNotice } from "./submission-notice";

// Lazy load heavy features for better mobile performance
const QRExtractionFeature = lazy(() => import("./qr-extraction-feature"));
const LocationServicesFeature = lazy(
	() => import("./location-services-feature"),
);

function SubmitButton({
	isSubmitting,
	qrExtracting,
	hasFile,
	isAuthenticated,
	isInCooldown,
	isDuplicateQr,
	mode,
}: {
	isSubmitting: boolean;
	qrExtracting: boolean;
	hasFile: boolean;
	isAuthenticated: boolean;
	isInCooldown: boolean;
	isDuplicateQr: boolean;
	mode: "create" | "edit";
}) {
	const isEdit = mode === "edit";
	const isDisabled = isEdit
		? isSubmitting || qrExtracting || isDuplicateQr
		: isSubmitting ||
			qrExtracting ||
			!hasFile ||
			!isAuthenticated ||
			isInCooldown ||
			isDuplicateQr;

	// Only explain the button when it can't be pressed.
	const helperText = isSubmitting
		? null
		: !isEdit && !isAuthenticated
			? "Log masuk diperlukan sebelum submission boleh dihantar."
			: !isEdit && isInCooldown
				? "Tunggu tempoh cooldown tamat sebelum menghantar submission baharu."
				: qrExtracting
					? "Tunggu sehingga QR selesai diproses."
					: !isEdit && !hasFile
						? "Muat naik gambar QR dahulu."
						: isDuplicateQr
							? "QR ini sudah ada dalam sistem. Tukar gambar QR untuk teruskan."
							: null;

	return (
		<div className="space-y-2">
			<Button
				type="submit"
				className="h-12 w-full text-base"
				disabled={isDisabled}
			>
				{isSubmitting ? (
					<>
						<Spinner size="small" className="mr-2" />
						{isEdit ? "Menyimpan..." : "Menghantar..."}
					</>
				) : !isEdit && !isAuthenticated ? (
					"Log masuk untuk hantar"
				) : isEdit ? (
					"Simpan perubahan"
				) : (
					"Hantar untuk semakan"
				)}
			</Button>
			{helperText && (
				<p className="text-center text-xs leading-relaxed text-muted-foreground">
					{helperText}
				</p>
			)}
		</div>
	);
}

// Basic fallback components for progressive enhancement
function QRUploadSkeleton() {
	return (
		<div className="space-y-2">
			<Skeleton className="h-6 w-1/2" />
			<Skeleton className="h-12 w-full" />
		</div>
	);
}

function BasicLocationInput() {
	return (
		<div className="space-y-2">
			<p className="text-sm text-muted-foreground">
				Memuatkan perkhidmatan lokasi...
			</p>
		</div>
	);
}

function RequiredMark() {
	return <span className="text-destructive">*</span>;
}

function FormSection({
	title,
	children,
}: {
	title: string;
	children: React.ReactNode;
}) {
	return (
		<section className="space-y-4">
			<h2 className="text-sm font-semibold text-foreground">{title}</h2>
			{children}
		</section>
	);
}

function SubmissionSuccess({ onAddAnother }: { onAddAnother: () => void }) {
	const headingRef = useRef<HTMLHeadingElement>(null);
	useEffect(() => {
		window.scrollTo({ top: 0 });
		headingRef.current?.focus();
	}, []);

	return (
		<div className="max-w-2xl pb-20 md:pb-6">
			<div className="space-y-4 rounded-lg border border-border/70 bg-card/70 p-6 text-center shadow-sm">
				<CheckCircle2 className="mx-auto h-10 w-10 text-primary" />
				<div className="space-y-1">
					<h2
						ref={headingRef}
						tabIndex={-1}
						className="text-lg font-semibold outline-none"
					>
						Jazakallahu khair!
					</h2>
					<p className="text-sm text-muted-foreground">
						Submission anda sedang disemak dan akan dipaparkan di direktori
						selepas diluluskan.
					</p>
				</div>
				<div className="flex flex-col gap-2 sm:flex-row">
					<Button asChild className="h-12 flex-1 text-base">
						<Link href="/my-contributions">Lihat sumbangan saya</Link>
					</Button>
					<Button
						type="button"
						variant="outline"
						className="h-12 flex-1 text-base"
						onClick={onAddAnother}
					>
						Tambah institusi lain
					</Button>
				</div>
			</div>
		</div>
	);
}

export type InstitutionEditPrefill = {
	id: string;
	name: string;
	category: (typeof CATEGORY_OPTIONS)[number];
	state: (typeof STATE_OPTIONS)[number];
	city: string;
	address: string | null;
	coords: [number, number] | null;
	qrImage: string | null;
	qrContent: string | null;
	socialMedia: {
		facebook?: string;
		instagram?: string;
		website?: string;
	} | null;
	contributorRemarks: string | null;
	sourceUrl: string | null;
	version: string;
};

export type InstitutionEditSaveResult =
	| { status: "success"; version: string }
	| { status: "stale" }
	| { status: "error"; errors: Record<string, string[]> };

type InstitutionFormProps = {
	mode: "create" | "edit";
	initialValues?: InstitutionEditPrefill | null;
	onSave?: (formData: FormData) => Promise<InstitutionEditSaveResult>;
	onSuccess?: (version?: string) => void;
	onCancel?: () => void;
	onStale?: () => void;
};

// Unmounting the form on success means "Tambah institusi lain" gets a fresh
// form, including the QR upload state that lives in child components.
export default function InstitutionFormOptimized() {
	const [submitted, setSubmitted] = useState(false);
	if (submitted) {
		return <SubmissionSuccess onAddAnother={() => setSubmitted(false)} />;
	}
	return <InstitutionForm mode="create" onSuccess={() => setSubmitted(true)} />;
}

export function InstitutionEditForm({
	initialValues,
	onSave,
	onSuccess,
	onCancel,
	onStale,
}: {
	initialValues: InstitutionEditPrefill;
	onSave: (formData: FormData) => Promise<InstitutionEditSaveResult>;
	onSuccess?: (version?: string) => void;
	onCancel?: () => void;
	onStale?: () => void;
}) {
	return (
		<InstitutionForm
			mode="edit"
			initialValues={initialValues}
			onSave={onSave}
			onSuccess={onSuccess}
			onCancel={onCancel}
			onStale={onStale}
		/>
	);
}

function InstitutionForm({
	mode,
	initialValues,
	onSave,
	onSuccess,
	onCancel,
	onStale,
}: InstitutionFormProps) {
	const { user } = useAuth();
	const isEdit = mode === "edit";
	const editInstitutionId = initialValues?.id
		? Number.parseInt(initialValues.id, 10)
		: undefined;

	/* QR and location state */
	const [qrContent, setQrContent] = useState<string | null>(null);
	const [qrStatus, setQrStatus] = useState({
		qrExtracting: false,
		qrExtractionFailed: false,
		hasAttemptedExtraction: false,
		hasFile: false,
	});
	const clearQrContentRef = useRef<(() => void) | null>(null);
	const setClearQrContent = useCallback((fn: (() => void) | null) => {
		clearQrContentRef.current = fn;
	}, []);

	const [duplicateFeedback, setDuplicateFeedback] = useState<Extract<
		SubmitInstitutionFormState,
		{ status: "error" }
	> | null>(null);
	const [additionalInfoExpanded, setAdditionalInfoExpanded] = useState(isEdit);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [enableAdvancedFeatures, setEnableAdvancedFeatures] = useState(false);
	const [cooldownEndsAt, setCooldownEndsAt] = useState<string | null>(null);

	/* React Hook Form */
	const form = useForm<InstitutionFormData>({
		resolver: zodResolver(extendedInstitutionFormClientSchema),
		defaultValues: {
			name: initialValues?.name ?? "",
			category: initialValues?.category,
			state: initialValues?.state,
			city: initialValues?.city ?? "",
			address: initialValues?.address ?? "",
			facebook: initialValues?.socialMedia?.facebook ?? "",
			instagram: initialValues?.socialMedia?.instagram ?? "",
			website: initialValues?.socialMedia?.website ?? "",
			contributorRemarks: initialValues?.contributorRemarks ?? "",
			fromSocialMedia: Boolean(initialValues?.sourceUrl),
			sourceUrl: initialValues?.sourceUrl ?? "",
			contributorId: user?.id ?? "",
			lat: initialValues?.coords ? String(initialValues.coords[0]) : "",
			lon: initialValues?.coords ? String(initialValues.coords[1]) : "",
		},
	});

	const {
		register,
		control,
		handleSubmit,
		formState: { errors },
		setValue,
		getValues,
		watch,
	} = form;

	const fromSocialMedia = watch("fromSocialMedia");
	const nameValue = watch("name");
	const stateValue = watch("state");

	// Prefill only overwrites a field that is empty or still holds the previous
	// prefill, so replacing the QR updates it but user edits are kept.
	const lastPrefillRef = useRef<DuitNowPrefill>({});
	const [prefilledName, setPrefilledName] = useState<string | null>(null);
	const latestQrContentRef = useRef<string | null>(null);
	const handleQrContentChange = useCallback(
		(content: string | null) => {
			setQrContent(content);
			setDuplicateFeedback(null);
			latestQrContentRef.current = content;
			if (!content) return;

			const prefill = readDuitNowPrefill(content) ?? {};
			const current = getValues();
			const last = lastPrefillRef.current;
			if (
				prefill.name &&
				(!current.name.trim() || current.name === last.name)
			) {
				setValue("name", prefill.name, { shouldValidate: true });
				setPrefilledName(prefill.name);
			}
			if (
				prefill.category &&
				(!current.category || current.category === last.category)
			) {
				setValue("category", prefill.category, { shouldValidate: true });
			}
			if (prefill.state && (!current.state || current.state === last.state)) {
				setValue("state", prefill.state, { shouldValidate: true });
			}
			lastPrefillRef.current = prefill;

			// Submit re-checks on the server, so a failed lookup here is harmless.
			checkQrDuplicate(content, editInstitutionId)
				.then((result) => {
					if (result && latestQrContentRef.current === content) {
						setDuplicateFeedback(result);
					}
				})
				.catch(() => {});
		},
		[getValues, setValue, editInstitutionId],
	);

	/* Progressive Enhancement: Enable advanced features after initial load */
	useEffect(() => {
		// Some mobile browsers (e.g., Safari iOS) don’t implement requestIdleCallback.
		// Fallback to setTimeout to avoid a ReferenceError and keep the enhancement logic working.
		const idleCb =
			typeof window !== "undefined" && "requestIdleCallback" in window
				? (
						window as Window & {
							requestIdleCallback: (cb: IdleRequestCallback) => number;
						}
					).requestIdleCallback
				: (cb: () => void) => window.setTimeout(cb, 0);

		const idleCancel =
			typeof window !== "undefined" && "cancelIdleCallback" in window
				? (
						window as Window & {
							cancelIdleCallback: (handle: number) => void;
						}
					).cancelIdleCallback
				: (id: number) => window.clearTimeout(id);

		const handle = idleCb(() => {
			setEnableAdvancedFeatures(true);
		});

		return () => idleCancel(handle);
	}, []);

	/* Update contributorId when user changes */
	useEffect(() => {
		if (user?.id) {
			setValue("contributorId", user.id);
		}
	}, [user?.id, setValue]);

	/* Proactive cooldown check on mount (new submissions only) */
	useEffect(() => {
		if (isEdit || !user?.id) return;

		getContributionCooldown()
			.then((result) => {
				if (result?.inCooldown && result.cooldownEndsAt) {
					setCooldownEndsAt(result.cooldownEndsAt);
				}
			})
			.catch((error) => {
				// The server still enforces the cooldown on submit.
				console.error("Failed to load contribution cooldown:", error);
			});
	}, [isEdit, user?.id]);

	/* Form submission handler */
	const onSubmit = async (data: InstitutionFormData) => {
		// Authentication check
		if (!user?.id) {
			toast.error("Ralat", {
				description:
					"Anda mesti log masuk untuk menghantar submission. Sila log masuk dan cuba lagi.",
			});
			return;
		}

		setIsSubmitting(true);
		setDuplicateFeedback(null);
		// Clear previous general errors
		form.clearErrors("root.general");

		try {
			const formData = new FormData();

			// Add form fields
			for (const [key, value] of Object.entries(data)) {
				if (key === "sourceUrl") {
					// Unchecking "from social media" clears an existing source URL.
					formData.append(
						"sourceUrl",
						data.fromSocialMedia && value ? value.toString() : "",
					);
					continue;
				}
				if (value !== undefined && value !== null) {
					formData.append(key, value.toString());
				}
			}

			// Manually append QR content from state
			if (qrContent) {
				formData.append("qrContent", qrContent);
			}

			// Add QR image file (from camera or gallery input)
			const qrImageInput = document.getElementById(
				"qrImage",
			) as HTMLInputElement | null;
			const qrImageGalleryInput = document.getElementById(
				"qrImage-gallery",
			) as HTMLInputElement | null;
			const qrFile =
				qrImageInput?.files?.[0] ?? qrImageGalleryInput?.files?.[0];
			if (qrFile) {
				// Keep QR extraction on the original file, then shrink the upload payload
				// only at submit time if the browser can produce a smaller image.
				let uploadFile = qrFile;
				try {
					const result = await validateAndCompressImage(qrFile, {
						maxWidth: 1600,
						maxHeight: 1600,
						quality: 0.88,
						maxFileSizeMB: 5,
					});

					if (
						result.isValid &&
						result.compressedFile &&
						result.compressedFile.size < qrFile.size
					) {
						uploadFile = result.compressedFile;
					}
				} catch (compressionError) {
					console.warn("QR compression skipped:", compressionError);
				}

				formData.append("qrImage", uploadFile);
			}

			const result = isEdit
				? await (onSave?.(formData) ?? {
						status: "error" as const,
						errors: {
							general: ["Gagal menyimpan perubahan. Sila cuba lagi."],
						},
					})
				: await submitInstitution(undefined, formData);

			if (result.status === "success") {
				if (isEdit) {
					toast.success("Perubahan disimpan", {
						description: "Submission anda masih dalam semakan.",
					});
					onSuccess?.(
						"version" in result && typeof result.version === "string"
							? result.version
							: undefined,
					);
				} else {
					posthog.capture("institution_submitted", {
						category: data.category,
					});
					onSuccess?.();
				}
				return;
			} else if (result.status === "stale") {
				toast.error("Submission telah berubah", {
					description: STALE_SUBMISSION_MESSAGE_MS,
				});
				onStale?.();
				return;
			} else if (result.status === "error") {
				// Handle rate limit with cooldown: show timer, don't set form error
				if (
					!isEdit &&
					"cooldownEndsAt" in result &&
					typeof result.cooldownEndsAt === "string"
				) {
					setCooldownEndsAt(result.cooldownEndsAt);
					return;
				}

				if (!isEdit && "code" in result && result.code === "duplicate_qr") {
					setDuplicateFeedback(
						result as Extract<SubmitInstitutionFormState, { status: "error" }>,
					);
					return;
				}

				// Errors for keys the form doesn't render (e.g. qrImage) would be
				// invisible as field errors, so show them in the general notice.
				const generalMessages: string[] = [];
				for (const [key, messages] of Object.entries(result.errors ?? {})) {
					if (key in extendedInstitutionFormClientSchema.shape) {
						form.setError(key as keyof InstitutionFormData, {
							type: "manual",
							message: messages.join(", "),
						});
					} else {
						generalMessages.push(...messages);
					}
				}
				if (generalMessages.length > 0) {
					form.setError("root.general", {
						type: "manual",
						message: generalMessages.join(" "),
					});
				}
			}
		} catch (error) {
			console.error("Form submission error:", error);
			toast.error("Ralat", {
				description: "Sesuatu yang tidak kena berlaku. Sila cuba lagi.",
			});
		} finally {
			setIsSubmitting(false);
		}
	};

	return (
		<form
			onSubmit={(event) => {
				setDuplicateFeedback(null);
				void handleSubmit(onSubmit)(event);
			}}
			onChangeCapture={(event) => {
				if (
					event.target instanceof HTMLInputElement &&
					event.target.type === "file"
				) {
					setDuplicateFeedback(null);
				}
			}}
			encType="multipart/form-data"
			className="max-w-2xl space-y-6 pb-20 md:pb-6"
		>
			<fieldset disabled={isSubmitting} className="space-y-6 sm:space-y-7">
				{/* Hidden fields */}
				<input
					type="hidden"
					{...register("contributorId")}
					value={user?.id ?? ""}
				/>
				<Controller
					name="lat"
					control={control}
					render={({ field }) => <input type="hidden" {...field} />}
				/>
				<Controller
					name="lon"
					control={control}
					render={({ field }) => <input type="hidden" {...field} />}
				/>

				<FormSection title="1. Gambar QR">
					<Suspense fallback={<QRUploadSkeleton />}>
						<QRExtractionFeature
							isSubmitting={isSubmitting}
							onQrContentChange={handleQrContentChange}
							onStatusChange={setQrStatus}
							onClearQrContent={setClearQrContent}
							optional={isEdit}
							initialImageUrl={initialValues?.qrImage ?? null}
						/>
					</Suspense>
					<div aria-live="polite" aria-atomic="true">
						{duplicateFeedback && (
							<SubmissionNotice
								message={
									duplicateFeedback.errors.general?.[0] ??
									"QR code ini telah pun wujud dalam sistem. Sila semak semula."
								}
								existingInstitution={duplicateFeedback.existingInstitution}
							/>
						)}
					</div>
				</FormSection>

				<FormSection title="2. Maklumat institusi">
					<Controller
						control={control}
						name="name"
						render={({ field, fieldState }) => (
							<Field className="space-y-2">
								<FieldLabel htmlFor="name" className="text-base font-medium">
									Nama institusi <RequiredMark />
								</FieldLabel>
								<Input
									id="name"
									{...field}
									placeholder="Contoh: Masjid Al-Falah"
									className={cn(
										"h-12 text-base",
										fieldState.invalid && "border-destructive",
									)}
									autoComplete="organization"
								/>
								{fieldState.error ? (
									<FieldError errors={[fieldState.error]} />
								) : (
									prefilledName &&
									nameValue === prefilledName && (
										<p className="text-xs text-muted-foreground">
											Diisi daripada kod QR. Sila semak nama penuh.
										</p>
									)
								)}
							</Field>
						)}
					/>

					{/* Category - mobile optimized */}
					<Controller
						name="category"
						control={control}
						render={({ field, fieldState }) => (
							<Field className="space-y-2">
								<FieldLabel className="text-base font-medium">
									Kategori <RequiredMark />
								</FieldLabel>
								<Select
									value={field.value ?? ""}
									onValueChange={field.onChange}
								>
									<SelectTrigger
										ref={field.ref}
										id="category"
										className={cn("h-12 w-full text-base")}
										aria-invalid={fieldState.invalid}
									>
										<SelectValue placeholder="Pilih kategori" />
									</SelectTrigger>
									<SelectContent>
										{CATEGORY_OPTIONS.map((c) => (
											<SelectItem key={c} value={c} className="capitalize">
												{toTitleCase(c)}
											</SelectItem>
										))}
									</SelectContent>
									{fieldState.invalid && (
										<FieldError errors={[fieldState.error]} />
									)}
								</Select>
							</Field>
						)}
					/>
				</FormSection>

				<FormSection title="3. Lokasi">
					{enableAdvancedFeatures ? (
						<Suspense fallback={<BasicLocationInput />}>
							<LocationServicesFeature setValue={setValue} />
						</Suspense>
					) : (
						<BasicLocationInput />
					)}
					<div className="grid grid-cols-1 gap-4">
						<Controller
							name="state"
							control={control}
							render={({ field, fieldState }) => (
								<Field className="space-y-2">
									<FieldLabel htmlFor="state" className="text-base font-medium">
										Negeri <RequiredMark />
									</FieldLabel>
									<Select
										value={field.value ?? ""}
										onValueChange={field.onChange}
									>
										<SelectTrigger
											ref={field.ref}
											id="state"
											className={cn("h-12 w-full text-base")}
											aria-invalid={fieldState.invalid}
										>
											<SelectValue placeholder="Pilih negeri" />
										</SelectTrigger>
										<SelectContent>
											{STATE_OPTIONS.map((s) => (
												<SelectItem key={s} value={s}>
													<span className="flex items-center gap-3">
														<Image
															src={`/flags/${s.replaceAll(".", "").replaceAll(" ", "-")}.svg`}
															alt=""
															width={32}
															height={18}
															className="border border-border object-cover"
														/>
														{s}
													</span>
												</SelectItem>
											))}
										</SelectContent>
									</Select>
									{fieldState.invalid && (
										<FieldError errors={[fieldState.error]} />
									)}
								</Field>
							)}
						/>
						<Controller
							name="city"
							control={control}
							render={({ field, fieldState }) => (
								<Field className="space-y-2">
									<FieldLabel htmlFor="city" className="text-base font-medium">
										Bandar <RequiredMark />
									</FieldLabel>
									<CityTownPicker
										ref={field.ref}
										id="city"
										value={field.value}
										onChange={field.onChange}
										onBlur={field.onBlur}
										state={stateValue}
										invalid={fieldState.invalid}
										className="h-12 text-base"
										placeholder="Cari atau taip bandar"
									/>
									{fieldState.invalid && (
										<FieldError errors={[fieldState.error]} />
									)}
								</Field>
							)}
						/>
					</div>
				</FormSection>

				<div className="space-y-3">
					<Button
						type="button"
						variant="ghost"
						onClick={() => setAdditionalInfoExpanded(!additionalInfoExpanded)}
						className="h-auto justify-start gap-2 p-0 text-base font-medium hover:bg-transparent"
						aria-expanded={additionalInfoExpanded}
					>
						<span>Maklumat Tambahan (Opsional)</span>
						{additionalInfoExpanded ? (
							<ChevronUp className="h-4 w-4" />
						) : (
							<ChevronDown className="h-4 w-4" />
						)}
					</Button>
					{additionalInfoExpanded && (
						<div className="space-y-4 rounded-lg border border-border/70 bg-card/60 p-4">
							<Controller
								name="contributorRemarks"
								control={control}
								render={({ field, fieldState }) => (
									<Field className="space-y-2">
										<FieldLabel
											htmlFor="contributorRemarks"
											className="text-base font-medium"
										>
											Info tambahan
										</FieldLabel>
										<textarea
											id="contributorRemarks"
											{...field}
											placeholder="Info tambahan berkenaan institusi ini"
											className={cn(
												"resize-vertical min-h-[100px] w-full rounded-md border bg-background px-3 py-2 text-base",
												fieldState.invalid && "border-destructive",
											)}
										/>
										{fieldState.invalid && (
											<FieldError errors={[fieldState.error]} />
										)}
									</Field>
								)}
							/>

							<Field className="space-y-2">
								<Controller
									name="fromSocialMedia"
									control={control}
									render={({ field }) => (
										<div className="flex items-center space-x-3">
											<input
												type="checkbox"
												id="fromSocialMedia"
												checked={field.value}
												onChange={field.onChange}
												onBlur={field.onBlur}
												name={field.name}
												ref={field.ref}
												className="h-4 w-4 rounded"
											/>
											<FieldLabel
												htmlFor="fromSocialMedia"
												className="text-base font-medium"
											>
												Saya dapat maklumat QR ini dari media sosial
											</FieldLabel>
										</div>
									)}
								/>
								{fromSocialMedia && (
									<Controller
										name="sourceUrl"
										control={control}
										render={({ field, fieldState }) => (
											<Field className="space-y-2 pl-6">
												<FieldLabel
													htmlFor="sourceUrl"
													className="text-sm font-medium"
												>
													Alamat web
												</FieldLabel>
												<Input
													id="sourceUrl"
													{...field}
													placeholder="https://facebook.com/post/123 atau URL Instagram"
													className={cn(
														"h-12 text-base",
														fieldState.invalid && "border-destructive",
													)}
													type="url"
												/>
												{fieldState.invalid && (
													<FieldError errors={[fieldState.error]} />
												)}
											</Field>
										)}
									/>
								)}
							</Field>

							<div className="space-y-3">
								<p className="text-sm font-medium">Media sosial</p>
								<Controller
									name="facebook"
									control={control}
									render={({ field, fieldState }) => (
										<Field className="space-y-2">
											<FieldLabel
												htmlFor="facebook"
												className="text-sm font-medium"
											>
												Facebook
											</FieldLabel>
											<Input
												id="facebook"
												{...field}
												placeholder="Pautan Facebook"
												className={cn(
													"h-12 text-base",
													fieldState.invalid && "border-destructive",
												)}
												type="url"
											/>
											{fieldState.invalid && (
												<FieldError errors={[fieldState.error]} />
											)}
										</Field>
									)}
								/>
								<Controller
									name="instagram"
									control={control}
									render={({ field, fieldState }) => (
										<Field className="space-y-2">
											<FieldLabel
												htmlFor="instagram"
												className="text-sm font-medium"
											>
												Instagram
											</FieldLabel>
											<Input
												id="instagram"
												{...field}
												placeholder="Pautan Instagram"
												className={cn(
													"h-12 text-base",
													fieldState.invalid && "border-destructive",
												)}
												type="url"
											/>
											{fieldState.invalid && (
												<FieldError errors={[fieldState.error]} />
											)}
										</Field>
									)}
								/>
								<Controller
									name="website"
									control={control}
									render={({ field, fieldState }) => (
										<Field className="space-y-2">
											<FieldLabel
												htmlFor="website"
												className="text-sm font-medium"
											>
												Website
											</FieldLabel>
											<Input
												id="website"
												{...field}
												placeholder="Pautan laman web"
												className={cn(
													"h-12 text-base",
													fieldState.invalid && "border-destructive",
												)}
												type="url"
											/>
											{fieldState.invalid && (
												<FieldError errors={[fieldState.error]} />
											)}
										</Field>
									)}
								/>
							</div>
						</div>
					)}
				</div>

				<div data-tour="contribute-submit" className="space-y-3">
					<SubmitButton
						isSubmitting={isSubmitting}
						qrExtracting={qrStatus.qrExtracting}
						hasFile={qrStatus.hasFile}
						isAuthenticated={!!user?.id}
						isInCooldown={!!cooldownEndsAt}
						isDuplicateQr={!!duplicateFeedback}
						mode={mode}
					/>
					{isEdit && onCancel && (
						<Button
							type="button"
							variant="outline"
							className="h-12 w-full text-base"
							disabled={isSubmitting}
							onClick={onCancel}
						>
							Batal
						</Button>
					)}
				</div>
			</fieldset>

			<output className="block" aria-live="polite" aria-atomic="true">
				{!isEdit && cooldownEndsAt ? (
					<CooldownTimer
						cooldownEndsAt={cooldownEndsAt}
						onCooldownEnd={() => setCooldownEndsAt(null)}
					/>
				) : errors.root?.general?.message ? (
					<SubmissionNotice message={errors.root.general.message} />
				) : null}
			</output>
		</form>
	);
}
