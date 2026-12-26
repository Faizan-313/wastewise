import { normalizeAnalysis, type NormalizedAnalysis } from "@/lib/api/conversation";

export interface ChatMessage {
	id: string;
	role: "user" | "assistant";
	content: string;
	/** Structured response data for assistant messages */
	analysis?: NormalizedAnalysis;
	/** Local-only preview URL (data URL for persistence across reloads) or name for user attachments */
	imagePreviewUrl?: string | null;
	imageName?: string | null;
	hasAudio?: boolean;
	audioLabel?: string | null;
	timestamp: string;
	failed?: boolean;
	errorMessage?: string;
}

export interface StoredConversation {
	chatId: string;
	title: string;
	preview: string;
	wasteCategory?: string | null;
	messages: ChatMessage[];
	createdAt: number;
	updatedAt: number;
	isPublic: boolean;
}

export const PUBLIC_CHAT_TTL_MS = 30 * 60 * 1000;
const MAX_STORED_CONVERSATIONS = 30;
const MAX_IMAGE_DATA_URL_LENGTH = 280_000; // keep browser storage lightweight

function getHistoryStorageKey(userEmail?: string | null): string {
	return userEmail
		? `wastewise-chats:user:${userEmail.trim().toLowerCase()}`
		: "wastewise-chats:guest";
}

function getActiveChatStorageKey(userEmail?: string | null): string {
	return userEmail
		? `wastewise-active-chat:user:${userEmail.trim().toLowerCase()}`
		: "wastewise-active-chat:guest";
}

export function isConversationExpired(conversation: Pick<StoredConversation, "chatId" | "updatedAt">): boolean {
	return (
		conversation.chatId.startsWith("public:") &&
		Date.now() - conversation.updatedAt > PUBLIC_CHAT_TTL_MS
	);
}

export function deriveConversationTitle(text: string, fallback = "New item chat"): string {
	const cleaned = text.replace(/\s+/g, " ").trim();
	if (!cleaned) {
		return fallback;
	}
	return cleaned.length > 52 ? `${cleaned.slice(0, 50).trimEnd()}…` : cleaned;
}

export function deriveConversationPreview(analysis: NormalizedAnalysis): string {
	if (analysis.wasteCategory) {
		return analysis.wasteCategory;
	}
	if (analysis.content) {
		const cleaned = analysis.content.replace(/\s+/g, " ").trim();
		return cleaned.length > 68 ? `${cleaned.slice(0, 66).trimEnd()}…` : cleaned;
	}
	if (analysis.disposalOptions[0]) {
		return analysis.disposalOptions[0];
	}
	return "Sustainability guidance";
}

function sanitizeMessageForStorage(message: ChatMessage): ChatMessage {
	// Never persist ephemeral blob: URLs; keep compact data: URLs or drop to imageName
	let safePreview = message.imagePreviewUrl ?? null;
	if (safePreview && (safePreview.startsWith("blob:") || safePreview.length > MAX_IMAGE_DATA_URL_LENGTH)) {
		safePreview = null;
	}
	return {
		...message,
		imagePreviewUrl: safePreview,
	};
}

function normalizeStoredConversation(raw: unknown): StoredConversation | null {
	if (typeof raw !== "object" || raw === null) {
		return null;
	}
	const item = raw as Record<string, unknown>;
	if (typeof item.chatId !== "string" || !item.chatId.trim()) {
		return null;
	}
	const rawMessages = Array.isArray(item.messages) ? item.messages : [];
	const messages: ChatMessage[] = [];
	for (const msg of rawMessages) {
		if (
			typeof msg !== "object" ||
			msg === null ||
			(msg.role !== "user" && msg.role !== "assistant") ||
			typeof msg.content !== "string"
		) {
			continue;
		}
		const record = msg as Record<string, unknown>;
		messages.push({
			id: typeof record.id === "string" ? record.id : `${record.role}-${Date.now()}-${messages.length}`,
			role: record.role as "user" | "assistant",
			content: record.content as string,
			analysis:
				record.role === "assistant"
					? normalizeAnalysis(record.analysis ?? record.content)
					: undefined,
			imagePreviewUrl:
				typeof record.imagePreviewUrl === "string" ? record.imagePreviewUrl : null,
			imageName: typeof record.imageName === "string" ? record.imageName : null,
			hasAudio: Boolean(record.hasAudio),
			audioLabel: typeof record.audioLabel === "string" ? record.audioLabel : null,
			timestamp:
				typeof record.timestamp === "string"
					? record.timestamp
					: new Date().toISOString(),
			failed: Boolean(record.failed),
		});
	}

	const legacySummary =
		typeof item.itemSummary === "string" ? item.itemSummary : "";
	const updatedAt = typeof item.updatedAt === "number" ? item.updatedAt : Date.now();
	const createdAt = typeof item.createdAt === "number" ? item.createdAt : updatedAt;
	const firstAssistant = messages.find((m) => m.role === "assistant")?.analysis;

	return {
		chatId: item.chatId,
		title:
			typeof item.title === "string" && item.title.trim()
				? item.title
				: deriveConversationTitle(legacySummary || "Item analysis"),
		preview:
			typeof item.preview === "string" && item.preview.trim()
				? item.preview
				: firstAssistant
					? deriveConversationPreview(firstAssistant)
					: "Waste guidance",
		wasteCategory:
			typeof item.wasteCategory === "string"
				? item.wasteCategory
				: firstAssistant?.wasteCategory ?? null,
		messages,
		createdAt,
		updatedAt,
		isPublic: item.chatId.startsWith("public:"),
	};
}

export function loadStoredConversations(userEmail?: string | null): StoredConversation[] {
	if (typeof window === "undefined") {
		return [];
	}

	const storage = userEmail ? window.localStorage : window.sessionStorage;
	try {
		const raw = storage.getItem(getHistoryStorageKey(userEmail));
		if (!raw) {
			// Check legacy sessionStorage key for signed-in users so existing chats aren't lost
			if (userEmail) {
				const legacyRaw = window.sessionStorage.getItem(
					`wastewise-recent-chats-${userEmail}`,
				);
				if (legacyRaw) {
					const legacyParsed: unknown = JSON.parse(legacyRaw);
					if (Array.isArray(legacyParsed)) {
						return legacyParsed
							.map(normalizeStoredConversation)
							.filter((c): c is StoredConversation => c !== null)
							.sort((a, b) => b.updatedAt - a.updatedAt);
					}
				}
			}
			return [];
		}
		const parsed: unknown = JSON.parse(raw);
		if (!Array.isArray(parsed)) {
			return [];
		}
		return parsed
			.map(normalizeStoredConversation)
			.filter((c): c is StoredConversation => c !== null)
			.filter((c) => (userEmail ? !c.isPublic : c.isPublic))
			.sort((a, b) => b.updatedAt - a.updatedAt);
	} catch {
		return [];
	}
}

export function saveStoredConversations(
	conversations: StoredConversation[],
	userEmail?: string | null,
): void {
	if (typeof window === "undefined") {
		return;
	}
	const storage = userEmail ? window.localStorage : window.sessionStorage;
	const trimmed = conversations
		.filter((c) => (userEmail ? !c.isPublic : c.isPublic))
		.sort((a, b) => b.updatedAt - a.updatedAt)
		.slice(0, MAX_STORED_CONVERSATIONS)
		.map((c) => ({
			...c,
			messages: c.messages.map(sanitizeMessageForStorage),
		}));

	try {
		storage.setItem(getHistoryStorageKey(userEmail), JSON.stringify(trimmed));
	} catch {
		// If storage quota is hit, strip inline image previews and retry once
		try {
			const compact = trimmed.map((c) => ({
				...c,
				messages: c.messages.map((m) => ({ ...m, imagePreviewUrl: null })),
			}));
			storage.setItem(getHistoryStorageKey(userEmail), JSON.stringify(compact));
		} catch {
			// Ignore quota failure
		}
	}
}

export function upsertStoredConversation(
	conversation: StoredConversation,
	userEmail?: string | null,
): StoredConversation[] {
	const existing = loadStoredConversations(userEmail);
	const next = [
		conversation,
		...existing.filter((item) => item.chatId !== conversation.chatId),
	]
		.sort((a, b) => b.updatedAt - a.updatedAt)
		.slice(0, MAX_STORED_CONVERSATIONS);
	saveStoredConversations(next, userEmail);
	return next;
}

export function deleteStoredConversation(
	chatId: string,
	userEmail?: string | null,
): StoredConversation[] {
	const next = loadStoredConversations(userEmail).filter(
		(item) => item.chatId !== chatId,
	);
	saveStoredConversations(next, userEmail);
	if (getActiveChatId(userEmail) === chatId) {
		setActiveChatId(null, userEmail);
	}
	return next;
}

export function getActiveChatId(userEmail?: string | null): string | null {
	if (typeof window === "undefined") {
		return null;
	}
	const storage = userEmail ? window.localStorage : window.sessionStorage;
	try {
		return storage.getItem(getActiveChatStorageKey(userEmail));
	} catch {
		return null;
	}
}

export function setActiveChatId(
	chatId: string | null,
	userEmail?: string | null,
): void {
	if (typeof window === "undefined") {
		return;
	}
	const storage = userEmail ? window.localStorage : window.sessionStorage;
	try {
		if (chatId) {
			storage.setItem(getActiveChatStorageKey(userEmail), chatId);
		} else {
			storage.removeItem(getActiveChatStorageKey(userEmail));
		}
	} catch {
		// Ignore
	}
}

/**
 * Creates a small JPEG data URL thumbnail so sent images remain visible
 * inside the conversation thread after reloading.
 */
export function createImageThumbnail(file: File): Promise<string | null> {
	return new Promise((resolve) => {
		const reader = new FileReader();
		reader.onerror = () => resolve(null);
		reader.onload = () => {
			if (typeof reader.result !== "string") {
				resolve(null);
				return;
			}
			const img = new Image();
			img.onerror = () => resolve(null);
			img.onload = () => {
				try {
					const maxDim = 480;
					const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
					const width = Math.max(1, Math.round(img.width * scale));
					const height = Math.max(1, Math.round(img.height * scale));
					const canvas = document.createElement("canvas");
					canvas.width = width;
					canvas.height = height;
					const ctx = canvas.getContext("2d");
					if (!ctx) {
						resolve(null);
						return;
					}
					ctx.drawImage(img, 0, 0, width, height);
					const dataUrl = canvas.toDataURL("image/jpeg", 0.72);
					resolve(dataUrl.length <= MAX_IMAGE_DATA_URL_LENGTH ? dataUrl : null);
				} catch {
					resolve(null);
				}
			};
			img.src = reader.result;
		};
		reader.readAsDataURL(file);
	});
}
