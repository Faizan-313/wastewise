import { ApiError, apiRequest } from "@/lib/api/client";
import { refreshAuthSession } from "@/lib/api/auth";

export const DONATION_ITEM_TYPES = [
	"clothing",
	"electronics",
	"furniture",
	"books",
	"toys",
	"building materials",
] as const;

export const DONATION_CONDITION_TYPES = [
	"excellent",
	"good",
	"bad",
	"very bad",
] as const;

export const DONATION_STATUSES = [
	"pending",
	"pickedUp",
	"processing",
	"accepted",
	"rejected",
	"return processing",
	"returned",
] as const;

export type DonationItemType = (typeof DONATION_ITEM_TYPES)[number];
export type DonationConditionType = (typeof DONATION_CONDITION_TYPES)[number];
export type DonationStatus = (typeof DONATION_STATUSES)[number];

export const ALLOWED_STATUS_TRANSITIONS: Readonly<
	Record<DonationStatus, readonly DonationStatus[]>
> = {
	pending: ["pickedUp", "rejected"],
	pickedUp: ["processing", "return processing"],
	processing: ["accepted", "rejected", "return processing"],
	accepted: [],
	rejected: ["return processing"],
	"return processing": ["returned"],
	returned: [],
};

export const DONATION_STATUS_LABELS: Record<DonationStatus, string> = {
	pending: "Pending",
	pickedUp: "Picked Up",
	processing: "Processing",
	accepted: "Accepted",
	rejected: "Rejected",
	"return processing": "Return Processing",
	returned: "Returned",
};

export interface DonationLocationPayload {
	country: string;
	state: string;
	city: string;
	zipCode: string;
	area: string;
	street: string;
	houseNumber: string;
	landmark: string;
}

export interface SubmitDonationPayload {
	itemType: DonationItemType;
	conditionType: DonationConditionType;
	conditionDescription: string;
	quantity: number;
	age: number;
	location: DonationLocationPayload;
	imageFile?: File | null;
}

export interface SubmitDonationResponse {
	message: string;
	donationId: string;
	itemId?: string;
}

export interface UpdateDonationStatusResponse {
	message: string;
	donationId: string;
	itemId: string;
	newStatus: DonationStatus;
}

/** Browser-cached summary since GET /api/donation is not yet implemented on backend. */
export interface CachedDonationRecord {
	donationId: string;
	itemId: string;
	itemType: DonationItemType;
	conditionType: DonationConditionType;
	quantity: number;
	city: string;
	state: string;
	status: DonationStatus;
	createdAt: string;
}

const MAX_CACHE_ITEMS = 25;

function getCacheKey(userEmail: string): string {
	return `wastewise-donations:${userEmail.trim().toLowerCase()}`;
}

export function loadCachedDonations(userEmail?: string | null): CachedDonationRecord[] {
	if (typeof window === "undefined" || !userEmail) {
		return [];
	}
	try {
		const raw = window.localStorage.getItem(getCacheKey(userEmail));
		if (!raw) return [];
		const parsed: unknown = JSON.parse(raw);
		return Array.isArray(parsed) ? (parsed as CachedDonationRecord[]) : [];
	} catch {
		return [];
	}
}

export function saveCachedDonation(
	record: CachedDonationRecord,
	userEmail?: string | null,
): CachedDonationRecord[] {
	if (typeof window === "undefined" || !userEmail) {
		return [record];
	}
	const existing = loadCachedDonations(userEmail);
	const next = [
		record,
		...existing.filter(
			(item) =>
				!(
					item.donationId === record.donationId &&
					item.itemId === record.itemId
				),
		),
	].slice(0, MAX_CACHE_ITEMS);
	try {
		window.localStorage.setItem(getCacheKey(userEmail), JSON.stringify(next));
	} catch {
		// Ignore storage quota errors
	}
	return next;
}

export function updateCachedDonationStatus(
	donationId: string,
	itemId: string,
	newStatus: DonationStatus,
	userEmail?: string | null,
): CachedDonationRecord[] {
	if (typeof window === "undefined" || !userEmail) {
		return [];
	}
	const next = loadCachedDonations(userEmail).map((item) =>
		item.donationId === donationId && item.itemId === itemId
			? { ...item, status: newStatus }
			: item,
	);
	try {
		window.localStorage.setItem(getCacheKey(userEmail), JSON.stringify(next));
	} catch {
		// Ignore
	}
	return next;
}

async function requestWithRefresh<T>(
	endpoint: string,
	options: { method: string; body: unknown; timeoutMs?: number },
): Promise<T> {
	try {
		return await apiRequest<T>(endpoint, options);
	} catch (error) {
		if (
			error instanceof ApiError &&
			error.status === 401 &&
			error.code === "UNAUTHORIZED"
		) {
			try {
				await refreshAuthSession();
				return await apiRequest<T>(endpoint, options);
			} catch {
				throw new ApiError({
					status: 401,
					code: "SESSION_EXPIRED",
					message: "Your session has expired. Please sign in again.",
				});
			}
		}
		throw error;
	}
}

export async function submitDonation(
	payload: SubmitDonationPayload,
): Promise<SubmitDonationResponse> {
	const formData = new FormData();
	formData.append("itemType", payload.itemType);
	formData.append("conditionType", payload.conditionType);
	formData.append("conditionDescription", payload.conditionDescription.trim());
	formData.append("quantity", String(payload.quantity));
	formData.append("age", String(payload.age));
	formData.append("location", JSON.stringify(payload.location));

	if (payload.imageFile) {
		formData.append("files", payload.imageFile, payload.imageFile.name);
	}

	const data = await requestWithRefresh<SubmitDonationResponse>(
		"/api/donation",
		{
			method: "POST",
			body: formData,
			timeoutMs: 60000,
		},
	);

	if (
		typeof data !== "object" ||
		data === null ||
		typeof data.donationId !== "string"
	) {
		throw new ApiError({
			status: 500,
			code: "INVALID_RESPONSE",
			message:
				"Received an unexpected response from the donation service.",
		});
	}

	return data;
}

export async function updateDonationStatus(
	donationId: string,
	itemId: string,
	status: DonationStatus,
): Promise<UpdateDonationStatusResponse> {
	const data = await requestWithRefresh<UpdateDonationStatusResponse>(
		`/api/donation/${encodeURIComponent(donationId.trim())}/items/${encodeURIComponent(itemId.trim())}/status`,
		{
			method: "PATCH",
			body: { status },
			timeoutMs: 20000,
		},
	);

	if (
		typeof data !== "object" ||
		data === null ||
		typeof data.newStatus !== "string"
	) {
		throw new ApiError({
			status: 500,
			code: "INVALID_RESPONSE",
			message:
				"Received an unexpected response from the donation service.",
		});
	}

	return data;
}

export function getDonationErrorMessage(error: unknown): string {
	if (!(error instanceof ApiError)) {
		return "Something went wrong while processing your donation request.";
	}

	if (error.isNetworkError || error.code === "INVALID_RESPONSE") {
		return error.message;
	}

	if (error.code === "SESSION_EXPIRED" || error.status === 401) {
		return "Your session has expired. Please sign in again.";
	}

	if (error.status === 403 || error.code === "FORBIDDEN") {
		const lower = error.message.toLowerCase();
		if (lower.includes("location")) {
			return "You are not assigned to this donation's location.";
		}
		return "Only admins or active Donation department employees can update donation status.";
	}

	if (error.status === 404 || error.code === "NOT_FOUND") {
		return "Donation record or item could not be found. Check the Donation ID and Item ID.";
	}

	if (error.code === "INVALID_LOCATION") {
		return error.message;
	}

	if (error.code === "IMAGE_AND_DETAIL_MISMATCH") {
		return error.message || "The uploaded image does not match the item details.";
	}

	if (error.code === "INVALID_DONATION") {
		return "A matching donation was submitted within the past week. Please wait before submitting the same item again.";
	}

	if (error.code === "INVALID_STATUS_TRANSITION") {
		return error.message;
	}

	if (error.status === 409 || error.code === "CONFLICT") {
		return error.message || "This donation was updated by another request. Please try again.";
	}

	if (error.status === 413 || error.code === "FILE_TOO_LARGE") {
		return "Image size must be 10 MB or smaller.";
	}

	if (error.status === 415 || error.code === "INVALID_IMAGE") {
		return "Please upload a valid JPEG, PNG, WebP, GIF, or HEIC image.";
	}

	if (error.code === "AI_SERVICE_ERROR") {
		return "We couldn't verify the donation details right now. Please try again shortly.";
	}

	if (error.status >= 500) {
		return "Our donation service is temporarily unavailable. Please try again shortly.";
	}

	return error.message || "Unable to complete the donation request.";
}
