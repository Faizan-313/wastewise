import { ApiError, apiRequest } from "@/lib/api/client";
import { refreshAuthSession } from "@/lib/api/auth";

export interface ConversationInputPayload {
	text?: string;
	imageFile?: File | null;
	audioFile?: File | Blob | null;
	audioFileName?: string;
}

export type AnalysisResponseType =
	| "initial_analysis"
	| "follow_up"
	| "clarification"
	| "recommendation";

/** Exact structured object returned by the backend inside `analysis`. */
export interface StructuredAnalysis {
	type?: AnalysisResponseType | string;
	content?: string;
	wasteCategory?: string | null;
	disposalOptions?: string[];
	safetyPrecautions?: string[];
	followUpQuestions?: string[];
	[key: string]: unknown;
}

/** Normalized shape consumed by all AI response UI components. */
export interface NormalizedAnalysis {
	responseType: AnalysisResponseType | string | null;
	content: string;
	wasteCategory: string | null;
	disposalOptions: string[];
	safetyPrecautions: string[];
	followUpQuestions: string[];
	extraFields: Array<{ key: string; label: string; value: string }>;
	isHazardous: boolean;
	recommendedActions: RecommendationAction[];
	isStructured: boolean;
}

export interface ConversationApiResponse {
	chatId: string;
	analysis: StructuredAnalysis | string;
}

export interface ConversationResult {
	chatId: string;
	analysis: NormalizedAnalysis;
}

export type RecommendationAction =
	| "reuse"
	| "repair"
	| "recycle"
	| "donate"
	| "special-disposal";

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set([
	"image/jpeg",
	"image/png",
	"image/webp",
	"image/gif",
	"image/heic",
	"image/heif",
]);

const KNOWN_ANALYSIS_KEYS = new Set([
	"type",
	"content",
	"wasteCategory",
	"disposalOptions",
	"safetyPrecautions",
	"followUpQuestions",
	"status",
]);

export function validateImageFile(file: File): string | null {
	if (!file.type || !file.type.startsWith("image/") || !ALLOWED_IMAGE_TYPES.has(file.type)) {
		return "Unsupported image format. Please choose a JPEG, PNG, WebP, GIF, or HEIC image.";
	}
	if (file.size === 0) {
		return "The selected image appears to be empty.";
	}
	if (file.size > MAX_FILE_SIZE_BYTES) {
		return "Image size must be 10 MB or smaller.";
	}
	return null;
}

export function validateAudioFile(file: File | Blob): string | null {
	if (file.type && !file.type.startsWith("audio/")) {
		return "Unsupported audio format. Please record or upload a valid audio file.";
	}
	if (file.size === 0) {
		return "The recorded audio is empty. Please try again.";
	}
	if (file.size > MAX_FILE_SIZE_BYTES) {
		return "Audio file must be 10 MB or smaller.";
	}
	return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cleanString(value: unknown): string | null {
	if (typeof value !== "string") {
		return null;
	}
	const trimmed = value.trim();
	return trimmed.length > 0 ? trimmed : null;
}

function cleanStringArray(value: unknown): string[] {
	if (Array.isArray(value)) {
		return value
			.map((item) => {
				if (typeof item === "string") {
					return item.trim();
				}
				if (isRecord(item)) {
					const title = cleanString(item.title ?? item.action ?? item.name);
					const desc = cleanString(item.description ?? item.details ?? item.instructions);
					if (title && desc) {
						return `${title}: ${desc}`;
					}
					return title ?? desc ?? "";
				}
				return "";
			})
			.filter((item) => item.length > 0);
	}
	const single = cleanString(value);
	if (!single) {
		return [];
	}
	return single
		.split("\n")
		.map((line) => line.replace(/^\s*(?:\d+\.|\*|-)\s*/, "").trim())
		.filter((line) => line.length > 0);
}

function extractMarkdownSection(text: string, headingPattern: RegExp): string | null {
	const match = headingPattern.exec(text);
	if (!match || match.index === undefined) {
		return null;
	}
	const start = match.index + match[0].length;
	const remaining = text.slice(start);
	const nextHeading = remaining.search(
		/\n\s*(?:\d+\.\s*)?\*\*(?:Waste Category|Disposal\/Reuse Options|Safety Precautions|Follow-Up Questions):?\*\*/i,
	);
	const content = nextHeading === -1 ? remaining : remaining.slice(0, nextHeading);
	return content.trim() || null;
}

function formatFieldLabel(key: string): string {
	return key
		.replace(/([a-z0-9])([A-Z])/g, "$1 $2")
		.replace(/[_-]+/g, " ")
		.replace(/\b\w/g, (char) => char.toUpperCase());
}

function detectActionsAndHazard(
	category: string | null,
	content: string,
	disposalOptions: string[],
	safetyPrecautions: string[],
): { recommendedActions: RecommendationAction[]; isHazardous: boolean } {
	const combined = [
		category ?? "",
		content,
		disposalOptions.join(" "),
		safetyPrecautions.join(" "),
	]
		.join("\n")
		.toLowerCase();

	const actions: RecommendationAction[] = [];
	if (/\breuse\b|\brepurpose\b/.test(combined)) actions.push("reuse");
	if (/\brepair\b|\bfix\b/.test(combined)) actions.push("repair");
	if (/\brecycl/.test(combined)) actions.push("recycle");
	if (/\bdonat/.test(combined)) actions.push("donate");
	if (
		/hazardous|e-waste|electronic waste|drop-off|special disposal|toxic|fire hazard|swollen|lithium|chemical|pesticide|solvent|fluorescent/.test(
			combined,
		)
	) {
		actions.push("special-disposal");
	}

	const meaningfulSafety = safetyPrecautions.filter(
		(item) => !/no special safety precautions|no specific safety precautions/i.test(item),
	);
	const isHazardous =
		meaningfulSafety.length > 0 &&
		/hazard|fire|explod|toxic|flammable|chemical|battery|lithium|swollen|puncture|corrosive|sharp|mercury|acid|shock|fume|leak/.test(
			combined,
		);

	return { recommendedActions: actions, isHazardous };
}

/**
 * Safely normalizes any backend `analysis` value (structured Gemini object,
 * partial object, extra fields, or plain-text string) into a stable render model.
 */
export function normalizeAnalysis(raw: unknown): NormalizedAnalysis {
	if (typeof raw === "string") {
		const trimmed = raw.trim();
		const category = extractMarkdownSection(
			trimmed,
			/(?:^|\n)\s*(?:\d+\.\s*)?\*\*Waste Category:?\*\*\s*/i,
		);
		const disposalBlock = extractMarkdownSection(
			trimmed,
			/(?:^|\n)\s*(?:\d+\.\s*)?\*\*Disposal\/Reuse Options:?\*\*\s*/i,
		);
		const safetyBlock = extractMarkdownSection(
			trimmed,
			/(?:^|\n)\s*(?:\d+\.\s*)?\*\*Safety Precautions:?\*\*\s*/i,
		);
		const followUpBlock = extractMarkdownSection(
			trimmed,
			/(?:^|\n)\s*(?:\d+\.\s*)?\*\*Follow-Up Questions:?\*\*\s*/i,
		);

		const disposalOptions = cleanStringArray(disposalBlock);
		const safetyPrecautions = cleanStringArray(safetyBlock);
		const followUpQuestions = cleanStringArray(followUpBlock);
		const hasSections =
			Boolean(category) ||
			disposalOptions.length > 0 ||
			safetyPrecautions.length > 0 ||
			followUpQuestions.length > 0;
		const content = hasSections ? "" : trimmed;
		const { recommendedActions, isHazardous } = detectActionsAndHazard(
			category,
			trimmed,
			disposalOptions,
			safetyPrecautions,
		);

		return {
			responseType: null,
			content,
			wasteCategory: category,
			disposalOptions,
			safetyPrecautions,
			followUpQuestions,
			extraFields: [],
			isHazardous,
			recommendedActions,
			isStructured: hasSections,
		};
	}

	if (isRecord(raw)) {
		const responseType = cleanString(raw.type);
		const content = cleanString(raw.content) ?? "";
		const wasteCategory = cleanString(raw.wasteCategory);
		const disposalOptions = cleanStringArray(raw.disposalOptions);
		const safetyPrecautions = cleanStringArray(raw.safetyPrecautions);
		const followUpQuestions = cleanStringArray(raw.followUpQuestions);

		const extraFields: Array<{ key: string; label: string; value: string }> = [];
		for (const [key, value] of Object.entries(raw)) {
			if (KNOWN_ANALYSIS_KEYS.has(key) || value === null || value === undefined) {
				continue;
			}
			if (typeof value === "string" && value.trim()) {
				extraFields.push({ key, label: formatFieldLabel(key), value: value.trim() });
			} else if (typeof value === "number" || typeof value === "boolean") {
				extraFields.push({ key, label: formatFieldLabel(key), value: String(value) });
			} else if (Array.isArray(value)) {
				const joined = cleanStringArray(value).join(" · ");
				if (joined) {
					extraFields.push({ key, label: formatFieldLabel(key), value: joined });
				}
			}
		}

		const { recommendedActions, isHazardous } = detectActionsAndHazard(
			wasteCategory,
			content,
			disposalOptions,
			safetyPrecautions,
		);

		const isStructured =
			Boolean(wasteCategory) ||
			disposalOptions.length > 0 ||
			safetyPrecautions.length > 0 ||
			followUpQuestions.length > 0 ||
			extraFields.length > 0;

		return {
			responseType,
			content,
			wasteCategory,
			disposalOptions,
			safetyPrecautions,
			followUpQuestions,
			extraFields,
			isHazardous,
			recommendedActions,
			isStructured,
		};
	}

	return {
		responseType: null,
		content: "We received a response, but it could not be formatted properly. Please try asking again.",
		wasteCategory: null,
		disposalOptions: [],
		safetyPrecautions: [],
		followUpQuestions: [],
		extraFields: [],
		isHazardous: false,
		recommendedActions: [],
		isStructured: false,
	};
}

function buildConversationFormData(payload: ConversationInputPayload): FormData {
	const formData = new FormData();
	const trimmedText = payload.text?.trim() ?? "";

	if (trimmedText) {
		formData.append("text", trimmedText);
	}

	if (payload.imageFile) {
		formData.append("files", payload.imageFile, payload.imageFile.name);
	}

	if (payload.audioFile) {
		const fileName =
			payload.audioFile instanceof File
				? payload.audioFile.name
				: (payload.audioFileName ?? "voice-note.webm");
		formData.append("files", payload.audioFile, fileName);
	}

	return formData;
}

function parseConversationResult(data: unknown): ConversationResult {
	if (
		!isRecord(data) ||
		typeof data.chatId !== "string" ||
		data.chatId.trim().length === 0 ||
		!("analysis" in data) ||
		data.analysis === null ||
		data.analysis === undefined
	) {
		throw new ApiError({
			status: 500,
			code: "INVALID_RESPONSE",
			message:
				"We received an unexpected response from the assistant. Please try again.",
		});
	}

	const normalized = normalizeAnalysis(data.analysis);
	if (
		!normalized.content &&
		!normalized.wasteCategory &&
		normalized.disposalOptions.length === 0 &&
		normalized.safetyPrecautions.length === 0 &&
		normalized.followUpQuestions.length === 0
	) {
		throw new ApiError({
			status: 500,
			code: "INVALID_RESPONSE",
			message:
				"The assistant returned an empty response. Please try again.",
		});
	}

	return {
		chatId: data.chatId.trim(),
		analysis: normalized,
	};
}

async function postConversationWithRefresh(
	endpoint: string,
	payload: ConversationInputPayload,
	signal?: AbortSignal,
): Promise<ConversationResult> {
	const execute = () =>
		apiRequest<ConversationApiResponse>(endpoint, {
			method: "POST",
			body: buildConversationFormData(payload),
			timeoutMs: 60000,
			signal,
		});

	try {
		const data = await execute();
		return parseConversationResult(data);
	} catch (error) {
		if (
			error instanceof ApiError &&
			error.status === 401 &&
			error.code === "UNAUTHORIZED"
		) {
			try {
				await refreshAuthSession();
				const retryData = await execute();
				return parseConversationResult(retryData);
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

export async function startConversation(
	payload: ConversationInputPayload,
	signal?: AbortSignal,
): Promise<ConversationResult> {
	return postConversationWithRefresh("/api/conversation", payload, signal);
}

export async function sendConversationMessage(
	chatId: string,
	payload: ConversationInputPayload,
	signal?: AbortSignal,
): Promise<ConversationResult> {
	return postConversationWithRefresh(
		`/api/conversation/${encodeURIComponent(chatId)}`,
		payload,
		signal,
	);
}

export function isAuthExpiredError(error: unknown): boolean {
	return (
		error instanceof ApiError &&
		(error.code === "SESSION_EXPIRED" || error.status === 401)
	);
}

export function isConversationUnavailableError(error: unknown): boolean {
	return (
		error instanceof ApiError &&
		(error.status === 404 || error.code === "NOT_FOUND" || error.code === "FORBIDDEN")
	);
}

export function getConversationErrorMessage(error: unknown): string {
	if (!(error instanceof ApiError)) {
		return "We couldn't analyze this item right now. Please try again.";
	}

	if (error.code === "SESSION_EXPIRED" || error.status === 401) {
		return "Your session has expired. Please sign in again.";
	}

	if (error.code === "REQUEST_TIMEOUT") {
		return "The request took too long to finish. Please check your connection and try again.";
	}

	if (error.isNetworkError) {
		return "Unable to connect to the server. Please check your connection and try again.";
	}

	if (error.code === "AUDIO_TO_TEXT_SERVICE_UNAVAILABLE") {
		return "Voice transcription is not available right now. Please type your message or attach a photo instead.";
	}

	if (error.code === "AUDIO_TO_TEXT_SERVICE_ERROR") {
		return "We couldn't transcribe that recording clearly. Please try again or type a short message.";
	}

	if (error.code === "AI_SERVICE_ERROR") {
		return "We couldn't analyze this item right now. Please try again in a moment.";
	}

	if (error.code === "INVALID_IMAGE") {
		return "That image couldn't be processed. Please upload a valid JPEG, PNG, WebP, GIF, or HEIC image.";
	}

	if (error.code === "INVALID_AUDIO") {
		return "That audio file couldn't be processed. Please try a different recording or audio format.";
	}

	if (error.status === 404 || error.code === "NOT_FOUND") {
		return "This conversation could not be found or has expired. Start a new chat to continue.";
	}

	if (error.status === 403 || error.code === "FORBIDDEN") {
		const lower = error.message.toLowerCase();
		if (lower.includes("cannot be mixed")) {
			return "Guest chats cannot be continued after signing in. Please start a new chat.";
		}
		return "Please sign in to continue this conversation.";
	}

	if (error.status === 400 || error.code === "BAD_REQUEST") {
		const lower = error.message.toLowerCase();
		if (lower.includes("invalid chatid")) {
			return "This conversation link is invalid. Please start a new chat.";
		}
		if (lower.includes("at most one")) {
			return "Please attach at most one image and one audio file per message.";
		}
		return "Please enter a message, attach a photo, or record audio before sending.";
	}

	if (error.status === 413) {
		return "One of your attached files is too large. Please keep files under 10 MB.";
	}

	if (error.status >= 500) {
		return "We couldn't reach our analysis service right now. Please try again shortly.";
	}

	return "We couldn't analyze this item right now. Please try again.";
}
