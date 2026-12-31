"use client";

import {
	useEffect,
	useMemo,
	useRef,
	useState,
	type ChangeEvent,
	type FormEvent,
} from "react";
import {
	AlertCircle,
	Check,
	CheckCircle2,
	ClipboardCopy,
	HeartHandshake,
	ImagePlus,
	Info,
	ShieldCheck,
	Trash2,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { useAppToast } from "@/components/toast-provider";
import { Button } from "@/components/ui/button";
import { validateImageFile } from "@/lib/api/conversation";
import {
	DONATION_CONDITION_TYPES,
	DONATION_ITEM_TYPES,
	DONATION_STATUSES,
	DONATION_STATUS_LABELS,
	getDonationErrorMessage,
	loadCachedDonations,
	saveCachedDonation,
	submitDonation,
	updateCachedDonationStatus,
	updateDonationStatus,
	type CachedDonationRecord,
	type DonationConditionType,
	type DonationItemType,
	type DonationStatus,
} from "@/lib/api/donation";
import {
	LOCATION_COUNTRIES,
	formatLocationLabel,
	getCitiesForState,
	getStatesForCountry,
} from "@/lib/constants/location";

const inputClass =
	"h-11 w-full rounded-xl border border-(--page-border) bg-(--page-bg) px-3.5 text-[15px] text-(--page-foreground) placeholder:text-(--page-faint) transition-colors outline-none focus-visible:border-(--page-accent) focus-visible:bg-(--page-surface) focus-visible:ring-2 focus-visible:ring-(--page-accent)/20 disabled:cursor-not-allowed disabled:opacity-60";

const labelClass = "block text-sm font-medium text-(--page-foreground)";

const STATUS_BADGE_STYLES: Record<DonationStatus, string> = {
	pending:
		"border-(--page-warning-border) bg-(--page-warning-bg) text-(--page-warning-text)",
	pickedUp:
		"border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300",
	processing:
		"border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300",
	accepted:
		"border-(--page-accent)/30 bg-(--page-chip) text-(--page-accent-text)",
	rejected:
		"border-(--page-danger-border) bg-(--page-danger-bg) text-(--page-danger-text)",
	"return processing":
		"border-(--page-warning-border) bg-(--page-warning-bg) text-(--page-warning-text)",
	returned:
		"border-(--page-border) bg-(--page-surface-subtle) text-(--page-muted)",
};

const TRANSITION_GUIDE: Array<{ from: DonationStatus; to: DonationStatus[] }> = [
	{ from: "pending", to: ["pickedUp", "rejected"] },
	{ from: "pickedUp", to: ["processing", "return processing"] },
	{ from: "processing", to: ["accepted", "rejected", "return processing"] },
	{ from: "rejected", to: ["return processing"] },
	{ from: "return processing", to: ["returned"] },
];

export function DonationsClient() {
	const { role } = useAuth();
	if (role === "admin" || role === "employee") {
		return <DonationManagementView role={role} />;
	}
	return <UserDonationCreateView />;
}

/**
 * Employees and Admins ONLY: status management & workflow view.
 * No donation creation form or donate button is rendered.
 */
function DonationManagementView({ role }: { role: "admin" | "employee" }) {
	const toast = useAppToast();
	const { user } = useAuth();
	const userEmail = user?.email ?? null;

	const [targetDonationId, setTargetDonationId] = useState("");
	const [targetItemId, setTargetItemId] = useState("");
	const [nextStatus, setNextStatus] = useState<DonationStatus>("pickedUp");
	const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
	const [statusError, setStatusError] = useState<string | null>(null);
	const [statusSuccess, setStatusSuccess] = useState<string | null>(null);

	async function handleStatusUpdate(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (isUpdatingStatus) return;

		setStatusError(null);
		setStatusSuccess(null);

		if (!targetDonationId.trim() || !targetItemId.trim()) {
			setStatusError("Both Donation ID and Item ID are required.");
			return;
		}

		setIsUpdatingStatus(true);
		try {
			const response = await updateDonationStatus(
				targetDonationId.trim(),
				targetItemId.trim(),
				nextStatus,
			);

			updateCachedDonationStatus(
				response.donationId,
				response.itemId,
				response.newStatus,
				userEmail,
			);

			setStatusSuccess(
				`Updated item ${response.itemId} to "${DONATION_STATUS_LABELS[response.newStatus]}".`,
			);
			toast.success(
				"Status updated",
				`Donation item is now ${DONATION_STATUS_LABELS[response.newStatus]}.`,
				"donation-status-ok",
			);
		} catch (error) {
			const message = getDonationErrorMessage(error);
			setStatusError(message);
			toast.error("Update failed", message, "donation-status-err");
		} finally {
			setIsUpdatingStatus(false);
		}
	}

	return (
		<div className="ww-container space-y-8 py-8 sm:py-10">
			<div className="space-y-1.5">
				<h1 className="text-3xl font-semibold tracking-tight text-(--page-foreground)">
					Donation Management
				</h1>
				<p className="text-base text-(--page-soft)">
					{role === "admin"
						? "Update donation item statuses across all WasteWise locations."
						: "Review and update donation item statuses for your assigned locations."}
				</p>
			</div>

			<div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
				<section className="space-y-5 rounded-2xl border border-(--page-border) bg-(--page-surface) p-6 sm:p-7">
					<div className="space-y-1 border-b border-(--page-border) pb-4">
						<div className="flex items-center gap-2.5">
							<ShieldCheck
								aria-hidden="true"
								className="size-5 text-(--page-accent-text)"
							/>
							<h2 className="text-lg font-semibold text-(--page-foreground)">
								Update Donation Status
							</h2>
						</div>
						<p className="text-sm text-(--page-soft)">
							{role === "admin"
								? "Admin accounts can update any valid donation transition across all cities."
								: "Server enforces that your account is active, belongs to the Donation department, and is assigned to the item's city."}
						</p>
					</div>

					{statusError && (
						<div
							role="alert"
							className="flex items-start gap-2.5 rounded-xl border border-(--page-danger-border) bg-(--page-danger-bg) p-3.5 text-sm text-(--page-danger-text)"
						>
							<AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
							<span>{statusError}</span>
						</div>
					)}

					{statusSuccess && (
						<div
							role="status"
							className="flex items-center gap-2 rounded-xl border border-(--page-accent)/30 bg-(--page-chip) p-3.5 text-sm font-medium text-(--page-accent-text)"
						>
							<CheckCircle2 aria-hidden="true" className="size-4.5 shrink-0" />
							<span>{statusSuccess}</span>
						</div>
					)}

					<form onSubmit={handleStatusUpdate} className="space-y-4">
						<div className="grid gap-4 sm:grid-cols-2">
							<div className="space-y-1.5">
								<label htmlFor="status-donation-id" className={labelClass}>
									Donation ID
								</label>
								<input
									id="status-donation-id"
									type="text"
									required
									value={targetDonationId}
									onChange={(e) => setTargetDonationId(e.target.value)}
									disabled={isUpdatingStatus}
									placeholder="MongoDB ObjectId"
									className={`${inputClass} font-mono text-sm`}
								/>
							</div>

							<div className="space-y-1.5">
								<label htmlFor="status-item-id" className={labelClass}>
									Item ID
								</label>
								<input
									id="status-item-id"
									type="text"
									required
									value={targetItemId}
									onChange={(e) => setTargetItemId(e.target.value)}
									disabled={isUpdatingStatus}
									placeholder="Embedded item ObjectId"
									className={`${inputClass} font-mono text-sm`}
								/>
							</div>
						</div>

						<div className="space-y-1.5">
							<label htmlFor="status-next" className={labelClass}>
								New status
							</label>
							<select
								id="status-next"
								value={nextStatus}
								onChange={(e) => setNextStatus(e.target.value as DonationStatus)}
								disabled={isUpdatingStatus}
								className={inputClass}
							>
								{DONATION_STATUSES.map((s) => (
									<option key={s} value={s}>
										{DONATION_STATUS_LABELS[s]}
									</option>
								))}
							</select>
						</div>

						<Button
							type="submit"
							variant="accent"
							size="lg"
							loading={isUpdatingStatus}
							loadingText="Updating status..."
							className="h-11 rounded-xl px-6"
						>
							Update Status
						</Button>
					</form>
				</section>

				<div className="space-y-5">
					<section className="space-y-4 rounded-2xl border border-(--page-border) bg-(--page-surface) p-6">
						<h2 className="text-base font-semibold text-(--page-foreground)">
							Allowed Status Transitions
						</h2>
						<ul className="space-y-2.5 text-sm">
							{TRANSITION_GUIDE.map(({ from, to }) => (
								<li
									key={from}
									className="flex flex-wrap items-center gap-2 border-b border-(--page-border) pb-2.5 last:border-b-0 last:pb-0"
								>
									<span
										className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE_STYLES[from]}`}
									>
										{DONATION_STATUS_LABELS[from]}
									</span>
									<span className="text-(--page-faint)">→</span>
									<div className="flex flex-wrap gap-1.5">
										{to.map((next) => (
											<span
												key={next}
												className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE_STYLES[next]}`}
											>
												{DONATION_STATUS_LABELS[next]}
											</span>
										))}
									</div>
								</li>
							))}
						</ul>
					</section>

					<div className="flex items-start gap-2.5 rounded-2xl border border-(--page-border) bg-(--page-surface) p-4 text-sm text-(--page-soft)">
						<Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-(--page-accent-text)" />
						<p>
							A live donation queue requires{" "}
							<code className="rounded bg-(--page-surface-subtle) px-1 py-0.5 font-mono text-xs">
								GET /api/donation
							</code>{" "}
							on the backend. Until then, paste a Donation ID and Item ID above to update status directly.
						</p>
					</div>
				</div>
			</div>
		</div>
	);
}

/**
 * Normal Users ONLY: create donations and review their own browser-cached submissions.
 */
function UserDonationCreateView() {
	const toast = useAppToast();
	const { user } = useAuth();
	const userEmail = user?.email ?? null;

	const [recentDonations, setRecentDonations] = useState<CachedDonationRecord[]>([]);

	const [itemType, setItemType] = useState<DonationItemType>("clothing");
	const [conditionType, setConditionType] = useState<DonationConditionType>("good");
	const [conditionDescription, setConditionDescription] = useState("");
	const [quantity, setQuantity] = useState("1");
	const [age, setAge] = useState("1");

	const [country, setCountry] = useState("india");
	const [state, setState] = useState("maharashtra");
	const [city, setCity] = useState("mumbai");
	const [zipCode, setZipCode] = useState("");
	const [area, setArea] = useState("");
	const [street, setStreet] = useState("");
	const [houseNumber, setHouseNumber] = useState("");
	const [landmark, setLandmark] = useState("");

	const [imageFile, setImageFile] = useState<File | null>(null);
	const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
	const imageInputRef = useRef<HTMLInputElement | null>(null);

	const [isSubmitting, setIsSubmitting] = useState(false);
	const [submitError, setSubmitError] = useState<string | null>(null);
	const [submitSuccess, setSubmitSuccess] = useState<{
		donationId: string;
		itemId?: string;
	} | null>(null);
	const [copiedKey, setCopiedKey] = useState<string | null>(null);

	const stateOptions = useMemo(() => getStatesForCountry(country), [country]);
	const cityOptions = useMemo(
		() => getCitiesForState(country, state),
		[country, state],
	);

	useEffect(() => {
		if (!userEmail) return;
		const timer = window.setTimeout(() => {
			setRecentDonations(loadCachedDonations(userEmail));
		}, 0);
		return () => window.clearTimeout(timer);
	}, [userEmail]);

	useEffect(() => {
		return () => {
			if (imagePreviewUrl) {
				URL.revokeObjectURL(imagePreviewUrl);
			}
		};
	}, [imagePreviewUrl]);

	function handleCountryChange(nextCountry: string) {
		setCountry(nextCountry);
		const states = getStatesForCountry(nextCountry);
		const firstState = states[0] ?? "";
		setState(firstState);
		const cities = getCitiesForState(nextCountry, firstState);
		setCity(cities[0] ?? "");
	}

	function handleStateChange(nextState: string) {
		setState(nextState);
		const cities = getCitiesForState(country, nextState);
		setCity(cities[0] ?? "");
	}

	function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
		const file = event.target.files?.[0];
		if (!file) return;
		const error = validateImageFile(file);
		if (error) {
			toast.error("Invalid image", error, "donation-image-error");
			event.target.value = "";
			return;
		}
		if (imagePreviewUrl) {
			URL.revokeObjectURL(imagePreviewUrl);
		}
		setImageFile(file);
		setImagePreviewUrl(URL.createObjectURL(file));
		setSubmitError(null);
	}

	function clearImage() {
		if (imagePreviewUrl) {
			URL.revokeObjectURL(imagePreviewUrl);
		}
		setImageFile(null);
		setImagePreviewUrl(null);
		if (imageInputRef.current) {
			imageInputRef.current.value = "";
		}
	}

	async function copyText(value: string, key: string) {
		try {
			await navigator.clipboard.writeText(value);
			setCopiedKey(key);
			window.setTimeout(() => setCopiedKey(null), 1800);
		} catch {
			toast.info("Copy failed", "Please copy the ID manually.", "copy-id");
		}
	}

	async function handleSubmitDonation(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (isSubmitting) return;

		setSubmitError(null);
		setSubmitSuccess(null);

		const parsedQty = Number(quantity);
		const parsedAge = Number(age);

		if (!conditionDescription.trim()) {
			setSubmitError("Please describe the item's condition.");
			return;
		}
		if (!Number.isInteger(parsedQty) || parsedQty <= 0) {
			setSubmitError("Quantity must be a positive whole number.");
			return;
		}
		if (!Number.isFinite(parsedAge) || parsedAge < 0) {
			setSubmitError("Age must be 0 or greater.");
			return;
		}
		if (
			!country ||
			!state ||
			!city ||
			!zipCode.trim() ||
			!area.trim() ||
			!street.trim() ||
			!houseNumber.trim() ||
			!landmark.trim()
		) {
			setSubmitError("Please complete all pickup address fields.");
			return;
		}

		setIsSubmitting(true);
		try {
			const response = await submitDonation({
				itemType,
				conditionType,
				conditionDescription,
				quantity: parsedQty,
				age: parsedAge,
				location: {
					country,
					state,
					city,
					zipCode: zipCode.trim(),
					area: area.trim(),
					street: street.trim(),
					houseNumber: houseNumber.trim(),
					landmark: landmark.trim(),
				},
				imageFile,
			});

			setSubmitSuccess({
				donationId: response.donationId,
				itemId: response.itemId,
			});

			if (response.itemId) {
				const updated = saveCachedDonation(
					{
						donationId: response.donationId,
						itemId: response.itemId,
						itemType,
						conditionType,
						quantity: parsedQty,
						city,
						state,
						status: "pending",
						createdAt: new Date().toISOString(),
					},
					userEmail,
				);
				setRecentDonations(updated);
			}

			setConditionDescription("");
			setQuantity("1");
			setAge("1");
			clearImage();

			toast.success(
				"Donation submitted",
				"Your item has been verified and saved with pending status.",
				"donation-submit",
			);
		} catch (error) {
			const message = getDonationErrorMessage(error);
			setSubmitError(message);
			toast.error("Submission failed", message, "donation-submit-error");
		} finally {
			setIsSubmitting(false);
		}
	}

	return (
		<div className="ww-container space-y-8 py-8 sm:py-10">
			<div className="space-y-1.5">
				<h1 className="text-3xl font-semibold tracking-tight text-(--page-foreground)">
					Donate an Item
				</h1>
				<p className="text-base text-(--page-soft)">
					Submit usable items for pickup with AI condition verification.
				</p>
			</div>

			<form
				onSubmit={handleSubmitDonation}
				className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]"
			>
				<section className="space-y-5 rounded-2xl border border-(--page-border) bg-(--page-surface) p-6 sm:p-7">
					<div className="flex items-center gap-2.5 border-b border-(--page-border) pb-4">
						<HeartHandshake
							aria-hidden="true"
							className="size-5 text-(--page-accent-text)"
						/>
						<h2 className="text-lg font-semibold text-(--page-foreground)">
							Item Details
						</h2>
					</div>

					{submitError && (
						<div
							role="alert"
							className="flex items-start gap-2.5 rounded-xl border border-(--page-danger-border) bg-(--page-danger-bg) p-3.5 text-sm text-(--page-danger-text)"
						>
							<AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
							<span>{submitError}</span>
						</div>
					)}

					{submitSuccess && (
						<div
							role="status"
							className="space-y-3 rounded-xl border border-(--page-accent)/30 bg-(--page-chip) p-4 text-sm text-(--page-foreground)"
						>
							<div className="flex items-center gap-2 font-semibold text-(--page-accent-text)">
								<CheckCircle2 aria-hidden="true" className="size-4.5" />
								Donation submitted successfully
							</div>
							<div className="grid gap-2 sm:grid-cols-2">
								<div className="flex items-center justify-between gap-2 rounded-lg bg-(--page-surface) px-3 py-2">
									<div className="min-w-0">
										<p className="text-[11px] text-(--page-faint)">
											Donation ID
										</p>
										<p className="truncate font-mono text-xs">
											{submitSuccess.donationId}
										</p>
									</div>
									<button
										type="button"
										onClick={() =>
											void copyText(submitSuccess.donationId, "donationId")
										}
										aria-label="Copy donation ID"
										className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-(--page-muted) hover:bg-(--page-chip)"
									>
										{copiedKey === "donationId" ? (
											<Check className="size-3.5 text-(--page-accent-text)" />
										) : (
											<ClipboardCopy className="size-3.5" />
										)}
									</button>
								</div>

								{submitSuccess.itemId && (
									<div className="flex items-center justify-between gap-2 rounded-lg bg-(--page-surface) px-3 py-2">
										<div className="min-w-0">
											<p className="text-[11px] text-(--page-faint)">
												Item ID
											</p>
											<p className="truncate font-mono text-xs">
												{submitSuccess.itemId}
											</p>
										</div>
										<button
											type="button"
											onClick={() =>
												void copyText(submitSuccess.itemId!, "itemId")
											}
											aria-label="Copy item ID"
											className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-(--page-muted) hover:bg-(--page-chip)"
										>
											{copiedKey === "itemId" ? (
												<Check className="size-3.5 text-(--page-accent-text)" />
											) : (
												<ClipboardCopy className="size-3.5" />
											)}
										</button>
									</div>
								)}
							</div>
						</div>
					)}

					<div className="grid gap-4 sm:grid-cols-2">
						<div className="space-y-1.5">
							<label htmlFor="donation-item-type" className={labelClass}>
								Item type
							</label>
							<select
								id="donation-item-type"
								value={itemType}
								onChange={(e) => setItemType(e.target.value as DonationItemType)}
								disabled={isSubmitting}
								className={inputClass}
							>
								{DONATION_ITEM_TYPES.map((type) => (
									<option key={type} value={type}>
										{formatLocationLabel(type)}
									</option>
								))}
							</select>
						</div>

						<div className="space-y-1.5">
							<label htmlFor="donation-condition" className={labelClass}>
								Condition
							</label>
							<select
								id="donation-condition"
								value={conditionType}
								onChange={(e) =>
									setConditionType(e.target.value as DonationConditionType)
								}
								disabled={isSubmitting}
								className={inputClass}
							>
								{DONATION_CONDITION_TYPES.map((cond) => (
									<option key={cond} value={cond}>
										{formatLocationLabel(cond)}
									</option>
								))}
							</select>
						</div>

						<div className="space-y-1.5">
							<label htmlFor="donation-quantity" className={labelClass}>
								Quantity
							</label>
							<input
								id="donation-quantity"
								type="number"
								min={1}
								step={1}
								required
								value={quantity}
								onChange={(e) => setQuantity(e.target.value)}
								disabled={isSubmitting}
								className={inputClass}
							/>
						</div>

						<div className="space-y-1.5">
							<label htmlFor="donation-age" className={labelClass}>
								Approximate age (years)
							</label>
							<input
								id="donation-age"
								type="number"
								min={0}
								step={0.5}
								required
								value={age}
								onChange={(e) => setAge(e.target.value)}
								disabled={isSubmitting}
								className={inputClass}
							/>
						</div>
					</div>

					<div className="space-y-1.5">
						<label htmlFor="donation-description" className={labelClass}>
							Condition description
						</label>
						<textarea
							id="donation-description"
							rows={3}
							required
							value={conditionDescription}
							onChange={(e) => setConditionDescription(e.target.value)}
							disabled={isSubmitting}
							placeholder="Describe the item's condition, any wear, missing parts, or accessories..."
							className="w-full resize-y rounded-xl border border-(--page-border) bg-(--page-bg) px-3.5 py-2.5 text-[15px] text-(--page-foreground) placeholder:text-(--page-faint) outline-none focus-visible:border-(--page-accent) focus-visible:bg-(--page-surface) focus-visible:ring-2 focus-visible:ring-(--page-accent)/20 disabled:opacity-60"
						/>
					</div>

					<div className="space-y-2">
						<label className={labelClass}>
							Item photo{" "}
							<span className="font-normal text-(--page-faint)">
								(optional, max 10 MB)
							</span>
						</label>
						<input
							ref={imageInputRef}
							type="file"
							accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif"
							onChange={handleImageChange}
							disabled={isSubmitting}
							className="sr-only"
							id="donation-image-input"
						/>

						{imagePreviewUrl ? (
							<div className="flex items-center gap-3 rounded-xl border border-(--page-border) bg-(--page-bg) p-2.5">
								{/* eslint-disable-next-line @next/next/no-img-element */}
								<img
									src={imagePreviewUrl}
									alt="Donation preview"
									className="size-16 rounded-lg object-cover"
								/>
								<div className="min-w-0 flex-1">
									<p className="truncate text-sm font-medium text-(--page-foreground)">
										{imageFile?.name}
									</p>
									<p className="text-xs text-(--page-faint)">
										Used by AI to verify item consistency
									</p>
								</div>
								<Button
									type="button"
									variant="ghost"
									size="icon-sm"
									aria-label="Remove photo"
									onClick={clearImage}
									disabled={isSubmitting}
								>
									<Trash2 aria-hidden="true" className="size-4" />
								</Button>
							</div>
						) : (
							<button
								type="button"
								disabled={isSubmitting}
								onClick={() => imageInputRef.current?.click()}
								className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-(--page-border-strong) bg-(--page-bg) px-4 py-5 text-sm font-medium text-(--page-muted) transition-colors hover:border-(--page-accent) hover:bg-(--page-chip) hover:text-(--page-foreground) disabled:opacity-50"
							>
								<ImagePlus aria-hidden="true" className="size-4.5 text-(--page-accent-text)" />
								Upload a photo of the item
							</button>
						)}
					</div>
				</section>

				<section className="flex flex-col justify-between space-y-5 rounded-2xl border border-(--page-border) bg-(--page-surface) p-6 sm:p-7">
					<div className="space-y-4">
						<h2 className="border-b border-(--page-border) pb-4 text-lg font-semibold text-(--page-foreground)">
							Pickup Location
						</h2>

						<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
							<div className="space-y-1.5">
								<label htmlFor="loc-country" className={labelClass}>
									Country
								</label>
								<select
									id="loc-country"
									value={country}
									onChange={(e) => handleCountryChange(e.target.value)}
									disabled={isSubmitting}
									className={inputClass}
								>
									{LOCATION_COUNTRIES.map((c) => (
										<option key={c} value={c}>
											{formatLocationLabel(c)}
										</option>
									))}
								</select>
							</div>

							<div className="space-y-1.5">
								<label htmlFor="loc-state" className={labelClass}>
									State / UT
								</label>
								<select
									id="loc-state"
									value={state}
									onChange={(e) => handleStateChange(e.target.value)}
									disabled={isSubmitting}
									className={inputClass}
								>
									{stateOptions.map((s) => (
										<option key={s} value={s}>
											{formatLocationLabel(s)}
										</option>
									))}
								</select>
							</div>

							<div className="space-y-1.5">
								<label htmlFor="loc-city" className={labelClass}>
									City
								</label>
								<select
									id="loc-city"
									value={city}
									onChange={(e) => setCity(e.target.value)}
									disabled={isSubmitting}
									className={inputClass}
								>
									{cityOptions.map((c) => (
										<option key={c} value={c}>
											{formatLocationLabel(c)}
										</option>
									))}
								</select>
							</div>

							<div className="space-y-1.5">
								<label htmlFor="loc-zip" className={labelClass}>
									ZIP / Postal code
								</label>
								<input
									id="loc-zip"
									type="text"
									required
									value={zipCode}
									onChange={(e) => setZipCode(e.target.value)}
									disabled={isSubmitting}
									placeholder="400001"
									className={inputClass}
								/>
							</div>

							<div className="space-y-1.5">
								<label htmlFor="loc-area" className={labelClass}>
									Area / Locality
								</label>
								<input
									id="loc-area"
									type="text"
									required
									value={area}
									onChange={(e) => setArea(e.target.value)}
									disabled={isSubmitting}
									placeholder="Bandra West"
									className={inputClass}
								/>
							</div>

							<div className="space-y-1.5">
								<label htmlFor="loc-street" className={labelClass}>
									Street
								</label>
								<input
									id="loc-street"
									type="text"
									required
									value={street}
									onChange={(e) => setStreet(e.target.value)}
									disabled={isSubmitting}
									placeholder="Hill Road"
									className={inputClass}
								/>
							</div>

							<div className="space-y-1.5">
								<label htmlFor="loc-house" className={labelClass}>
									House / Flat no.
								</label>
								<input
									id="loc-house"
									type="text"
									required
									value={houseNumber}
									onChange={(e) => setHouseNumber(e.target.value)}
									disabled={isSubmitting}
									placeholder="12A"
									className={inputClass}
								/>
							</div>

							<div className="space-y-1.5">
								<label htmlFor="loc-landmark" className={labelClass}>
									Landmark
								</label>
								<input
									id="loc-landmark"
									type="text"
									required
									value={landmark}
									onChange={(e) => setLandmark(e.target.value)}
									disabled={isSubmitting}
									placeholder="Near City Park"
									className={inputClass}
								/>
							</div>
						</div>
					</div>

					<Button
						type="submit"
						variant="accent"
						size="lg"
						loading={isSubmitting}
						loadingText="Verifying & submitting..."
						className="h-12 w-full rounded-xl text-base font-semibold"
					>
						<HeartHandshake aria-hidden="true" className="size-4.5" />
						Submit Donation
					</Button>
				</section>
			</form>

			<section className="space-y-3">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<h2 className="text-lg font-semibold text-(--page-foreground)">
						Your Recent Submissions
					</h2>
					<span className="inline-flex items-center gap-1.5 text-xs text-(--page-faint)">
						<Info aria-hidden="true" className="size-3.5" />
						Cached in this browser until <code className="font-mono">GET /api/donation</code> is added
					</span>
				</div>

				{recentDonations.length === 0 ? (
					<div className="rounded-2xl border border-(--page-border) bg-(--page-surface) px-6 py-8 text-center text-sm text-(--page-soft)">
						No donations submitted in this browser yet.
					</div>
				) : (
					<ul className="divide-y divide-(--page-border) overflow-hidden rounded-2xl border border-(--page-border) bg-(--page-surface)">
						{recentDonations.map((record) => (
							<li
								key={`${record.donationId}-${record.itemId}`}
								className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
							>
								<div className="min-w-0 space-y-1">
									<div className="flex flex-wrap items-center gap-2">
										<span className="text-sm font-semibold text-(--page-foreground)">
											{formatLocationLabel(record.itemType)} × {record.quantity}
										</span>
										<span
											className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE_STYLES[record.status]}`}
										>
											{DONATION_STATUS_LABELS[record.status]}
										</span>
									</div>
									<p className="text-xs text-(--page-soft)">
										{formatLocationLabel(record.conditionType)} ·{" "}
										{formatLocationLabel(record.city)},{" "}
										{formatLocationLabel(record.state)} ·{" "}
										{new Date(record.createdAt).toLocaleDateString()}
									</p>
									<p className="truncate font-mono text-[11px] text-(--page-faint)">
										Donation: {record.donationId} · Item: {record.itemId}
									</p>
								</div>
							</li>
						))}
					</ul>
				)}
			</section>
		</div>
	);
}
