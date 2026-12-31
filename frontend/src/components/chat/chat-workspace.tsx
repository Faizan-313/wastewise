"use client";

import {
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import Link from "next/link";
import {
	AlertCircle,
	ArrowUpRight,
	BatteryWarning,
	Headphones,
	Leaf,
	Loader2,
	LogIn,
	Menu,
	PanelLeftOpen,
	Shirt,
	Smartphone,
	SquarePen,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { ChatComposer } from "@/components/chat/chat-composer";
import {
	ChatMessageRow,
	PendingAiMessage,
} from "@/components/chat/chat-message";
import { ChatSidebar } from "@/components/chat/chat-sidebar";
import { ThemeToggle } from "@/components/theme-toggle";
import { useAppToast } from "@/components/toast-provider";
import { UserMenu } from "@/components/user-menu";
import {
	getConversationErrorMessage,
	isAuthExpiredError,
	isConversationUnavailableError,
	sendConversationMessage,
	startConversation,
	validateAudioFile,
	validateImageFile,
	type ConversationInputPayload,
} from "@/lib/api/conversation";
import {
	createImageThumbnail,
	deleteStoredConversation,
	deriveConversationPreview,
	deriveConversationTitle,
	getActiveChatId,
	isConversationExpired,
	loadStoredConversations,
	setActiveChatId,
	upsertStoredConversation,
	type ChatMessage,
	type StoredConversation,
} from "@/lib/storage/conversations";

const STARTER_SUGGESTIONS = [
	{
		text: "How do I recycle an old phone?",
		icon: Smartphone,
	},
	{
		text: "Can I repair my broken headphones?",
		icon: Headphones,
	},
	{
		text: "How should I dispose of used batteries?",
		icon: BatteryWarning,
	},
	{
		text: "What can I do with old clothes?",
		icon: Shirt,
	},
];

function createMessageId(role: "user" | "assistant"): string {
	return `${role}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

interface PendingAttachmentSnapshot {
	text: string;
	imageFile: File | null;
	audioFile: File | Blob | null;
	audioFileName: string | null;
	isInitial: boolean;
}

export function ChatWorkspace() {
	const toast = useAppToast();
	const { user, status: authStatus, isAuthenticated, clearLocalSession } = useAuth();
	const userEmail = isAuthenticated ? user?.email ?? null : null;

	const [conversations, setConversations] = useState<StoredConversation[]>([]);
	const [isLoadingHistory, setIsLoadingHistory] = useState(true);
	const [historyError, setHistoryError] = useState<string | null>(null);

	const [activeChatId, setActiveChatIdState] = useState<string | null>(null);
	const [messages, setMessages] = useState<ChatMessage[]>([]);
	const [activeTitle, setActiveTitle] = useState<string>("");
	const [activeCreatedAt, setActiveCreatedAt] = useState<number>(0);

	const [draft, setDraft] = useState("");
	const [imageFile, setImageFile] = useState<File | null>(null);
	const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
	const [audioBlob, setAudioBlob] = useState<File | Blob | null>(null);
	const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
	const [audioFileName, setAudioFileName] = useState<string | null>(null);

	const [isRecording, setIsRecording] = useState(false);
	const [recordingSeconds, setRecordingSeconds] = useState(0);

	const [isSending, setIsSending] = useState(false);
	const [isProcessingImage, setIsProcessingImage] = useState(false);
	const [pendingSuggestion, setPendingSuggestion] = useState<string | null>(null);
	const [sendingMeta, setSendingMeta] = useState<{
		hasAudio: boolean;
		hasImage: boolean;
	}>({ hasAudio: false, hasImage: false });
	const [retryingMessageId, setRetryingMessageId] = useState<string | null>(null);

	const [conversationBanner, setConversationBanner] = useState<{
		type: "expired-session" | "expired-chat" | "error";
		message: string;
	} | null>(null);

	const [sidebarOpenDesktop, setSidebarOpenDesktop] = useState(true);
	const [sidebarOpenMobile, setSidebarOpenMobile] = useState(false);

	const inFlightRef = useRef(false);
	const retryPayloadsRef = useRef<Map<string, PendingAttachmentSnapshot>>(new Map());
	const messagesEndRef = useRef<HTMLDivElement | null>(null);
	const mediaRecorderRef = useRef<MediaRecorder | null>(null);
	const mediaStreamRef = useRef<MediaStream | null>(null);
	const audioChunksRef = useRef<Blob[]>([]);
	const timerRef = useRef<number | null>(null);

	// Load scoped conversation history once auth state settles
	useEffect(() => {
		if (authStatus === "loading") {
			return;
		}
		const timer = window.setTimeout(() => {
			try {
				const loaded = loadStoredConversations(userEmail);
				setConversations(loaded);
				setHistoryError(null);

				const savedActiveId = getActiveChatId(userEmail);
				if (savedActiveId) {
					const matched = loaded.find((c) => c.chatId === savedActiveId);
					if (matched) {
						setActiveChatIdState(matched.chatId);
						setMessages(matched.messages);
						setActiveTitle(matched.title);
						setActiveCreatedAt(matched.createdAt);
						if (isConversationExpired(matched)) {
							setConversationBanner({
								type: "expired-chat",
								message:
									"This guest conversation has likely expired. Start a new chat to continue asking questions.",
							});
						} else {
							setConversationBanner(null);
						}
					} else {
						setActiveChatIdState(null);
						setMessages([]);
						setActiveTitle("");
						setActiveCreatedAt(0);
					}
				} else {
					setActiveChatIdState(null);
					setMessages([]);
					setActiveTitle("");
					setActiveCreatedAt(0);
				}
			} catch {
				setHistoryError("Unable to load saved conversations.");
			} finally {
				setIsLoadingHistory(false);
			}
		}, 0);

		return () => window.clearTimeout(timer);
	}, [authStatus, userEmail]);

	// Scroll to latest message smoothly
	useEffect(() => {
		messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
	}, [messages.length, isSending]);

	// Clean up object URLs
	useEffect(() => {
		return () => {
			if (imagePreviewUrl && imagePreviewUrl.startsWith("blob:")) {
				URL.revokeObjectURL(imagePreviewUrl);
			}
		};
	}, [imagePreviewUrl]);

	useEffect(() => {
		return () => {
			if (audioPreviewUrl && audioPreviewUrl.startsWith("blob:")) {
				URL.revokeObjectURL(audioPreviewUrl);
			}
		};
	}, [audioPreviewUrl]);

	// Clean up active media recording on unmount
	useEffect(() => {
		return () => {
			if (timerRef.current) {
				window.clearInterval(timerRef.current);
			}
			mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
		};
	}, []);

	const clearImage = useCallback(() => {
		setImagePreviewUrl((prev) => {
			if (prev && prev.startsWith("blob:")) URL.revokeObjectURL(prev);
			return null;
		});
		setImageFile(null);
	}, []);

	const clearAudio = useCallback(() => {
		setAudioPreviewUrl((prev) => {
			if (prev && prev.startsWith("blob:")) URL.revokeObjectURL(prev);
			return null;
		});
		setAudioBlob(null);
		setAudioFileName(null);
		setRecordingSeconds(0);
	}, []);

	const handleImageSelect = useCallback(
		(file: File) => {
			const error = validateImageFile(file);
			if (error) {
				toast.error("Invalid image", error, "chat-image-error");
				return;
			}
			setImagePreviewUrl((prev) => {
				if (prev && prev.startsWith("blob:")) URL.revokeObjectURL(prev);
				return URL.createObjectURL(file);
			});
			setImageFile(file);
		},
		[toast],
	);

	const handleAudioSelect = useCallback(
		(file: File) => {
			const error = validateAudioFile(file);
			if (error) {
				toast.error("Invalid audio file", error, "chat-audio-error");
				return;
			}
			setAudioPreviewUrl((prev) => {
				if (prev && prev.startsWith("blob:")) URL.revokeObjectURL(prev);
				return URL.createObjectURL(file);
			});
			setAudioBlob(file);
			setAudioFileName(file.name);
		},
		[toast],
	);

	const stopRecording = useCallback(() => {
		if (timerRef.current) {
			window.clearInterval(timerRef.current);
			timerRef.current = null;
		}
		if (
			mediaRecorderRef.current &&
			mediaRecorderRef.current.state !== "inactive"
		) {
			mediaRecorderRef.current.stop();
		}
		setIsRecording(false);
	}, []);

	const startRecording = useCallback(async () => {
		if (
			typeof navigator === "undefined" ||
			!navigator.mediaDevices?.getUserMedia ||
			typeof MediaRecorder === "undefined"
		) {
			toast.error(
				"Voice input unavailable",
				"Your browser doesn't support recording audio. You can upload an audio file instead.",
				"chat-mic-unsupported",
			);
			return;
		}

		try {
			const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
			mediaStreamRef.current = stream;
			audioChunksRef.current = [];

			const recorder = new MediaRecorder(stream);
			mediaRecorderRef.current = recorder;

			recorder.ondataavailable = (event) => {
				if (event.data.size > 0) {
					audioChunksRef.current.push(event.data);
				}
			};

			recorder.onstop = () => {
				const mimeType = recorder.mimeType || "audio/webm";
				const blob = new Blob(audioChunksRef.current, { type: mimeType });
				const validationError = validateAudioFile(blob);
				if (validationError) {
					toast.error("Recording error", validationError, "chat-audio-error");
				} else {
					setAudioPreviewUrl((prev) => {
						if (prev && prev.startsWith("blob:")) URL.revokeObjectURL(prev);
						return URL.createObjectURL(blob);
					});
					setAudioBlob(blob);
					setAudioFileName("voice-note.webm");
				}
				stream.getTracks().forEach((track) => track.stop());
				mediaStreamRef.current = null;
			};

			recorder.start();
			setIsRecording(true);
			setRecordingSeconds(0);
			timerRef.current = window.setInterval(() => {
				setRecordingSeconds((prev) => prev + 1);
			}, 1000);
		} catch {
			toast.error(
				"Microphone permission denied",
				"Allow microphone access in your browser settings or upload an audio file instead.",
				"chat-mic-denied",
			);
		}
	}, [toast]);

	const handleToggleRecording = useCallback(() => {
		if (isRecording) {
			stopRecording();
		} else {
			void startRecording();
		}
	}, [isRecording, startRecording, stopRecording]);

	const handleNewChat = useCallback(() => {
		if (isRecording) stopRecording();
		setActiveChatIdState(null);
		setActiveChatId(null, userEmail);
		setMessages([]);
		setActiveTitle("");
		setActiveCreatedAt(0);
		setConversationBanner(null);
		setDraft("");
		clearImage();
		clearAudio();
	}, [isRecording, stopRecording, userEmail, clearImage, clearAudio]);

	const handleSelectChat = useCallback(
		(chatId: string) => {
			const target = conversations.find((c) => c.chatId === chatId);
			if (!target) {
				toast.error(
					"Conversation unavailable",
					"That conversation could not be found.",
					"chat-select-missing",
				);
				return;
			}
			if (isRecording) stopRecording();
			setActiveChatIdState(target.chatId);
			setActiveChatId(target.chatId, userEmail);
			setMessages(target.messages);
			setActiveTitle(target.title);
			setActiveCreatedAt(target.createdAt);
			setDraft("");
			clearImage();
			clearAudio();
			if (isConversationExpired(target)) {
				setConversationBanner({
					type: "expired-chat",
					message:
						"This guest conversation has likely expired. Start a new chat if sending a follow-up fails.",
				});
			} else {
				setConversationBanner(null);
			}
		},
		[conversations, isRecording, stopRecording, userEmail, clearImage, clearAudio, toast],
	);

	const handleDeleteChat = useCallback(
		(chatId: string) => {
			const next = deleteStoredConversation(chatId, userEmail);
			setConversations(next);
			if (activeChatId === chatId) {
				setActiveChatIdState(null);
				setMessages([]);
				setActiveTitle("");
				setActiveCreatedAt(0);
				setConversationBanner(null);
			}
			toast.info(
				"Conversation removed",
				"Removed from your browser chat list.",
				"chat-delete",
			);
		},
		[userEmail, activeChatId, toast],
	);

	const submitPayload = useCallback(
		async (options: {
			text: string;
			imageFile: File | null;
			audioFile: File | Blob | null;
			audioFileName: string | null;
			fromComposer: boolean;
		}) => {
			if (inFlightRef.current) return;

			const trimmedText = options.text.trim();
			if (!trimmedText && !options.imageFile && !options.audioFile) {
				toast.warning(
					"Empty message",
					"Please type a message, attach a photo, or record a voice note.",
					"chat-empty",
				);
				return;
			}

			inFlightRef.current = true;
			setIsSending(true);
			setConversationBanner(null);
			setSendingMeta({
				hasAudio: Boolean(options.audioFile),
				hasImage: Boolean(options.imageFile),
			});

			const isInitial = !activeChatId;
			const userMsgId = createMessageId("user");
			const nowIso = new Date().toISOString();

			// Create compact thumbnail for display & storage
			let thumbnailUrl: string | null = null;
			if (options.imageFile) {
				setIsProcessingImage(true);
				try {
					thumbnailUrl =
						(await createImageThumbnail(options.imageFile)) ??
						(options.fromComposer ? imagePreviewUrl : null);
				} finally {
					setIsProcessingImage(false);
				}
			}

			const userMessage: ChatMessage = {
				id: userMsgId,
				role: "user",
				content:
					trimmedText ||
					(options.imageFile && options.audioFile
						? "Sent an image and voice note"
						: options.imageFile
							? "Analyze this item photo"
							: "Sent a voice note"),
				imagePreviewUrl: thumbnailUrl,
				imageName: options.imageFile?.name ?? null,
				hasAudio: Boolean(options.audioFile),
				audioLabel: options.audioFileName || (options.audioFile ? "Voice note" : null),
				timestamp: nowIso,
			};

			// Store payload for safe retry without making user re-type or re-attach
			retryPayloadsRef.current.set(userMsgId, {
				text: trimmedText,
				imageFile: options.imageFile,
				audioFile: options.audioFile,
				audioFileName: options.audioFileName,
				isInitial,
			});

			const baseMessages = [...messages, userMessage];
			setMessages(baseMessages);

			if (options.fromComposer) {
				setDraft("");
				clearImage();
				clearAudio();
			}

			const requestPayload: ConversationInputPayload = {
				text: trimmedText || undefined,
				imageFile: options.imageFile,
				audioFile: options.audioFile,
				audioFileName: options.audioFileName ?? undefined,
			};

			try {
				const result = isInitial
					? await startConversation(requestPayload)
					: await sendConversationMessage(activeChatId, requestPayload);

				const assistantMessage: ChatMessage = {
					id: createMessageId("assistant"),
					role: "assistant",
					content: result.analysis.content,
					analysis: result.analysis,
					timestamp: new Date().toISOString(),
				};

				retryPayloadsRef.current.delete(userMsgId);

				const nextMessages = [...baseMessages, assistantMessage];
				const resolvedTitle =
					activeTitle ||
					deriveConversationTitle(
						trimmedText ||
							result.analysis.wasteCategory ||
							options.imageFile?.name ||
							"Item analysis",
					);
				const createdAt = activeCreatedAt || Date.now();

				setActiveChatIdState(result.chatId);
				setActiveTitle(resolvedTitle);
				setActiveCreatedAt(createdAt);
				setMessages(nextMessages);
				setActiveChatId(result.chatId, userEmail);

				const updatedList = upsertStoredConversation(
					{
						chatId: result.chatId,
						title: resolvedTitle,
						preview: deriveConversationPreview(result.analysis),
						wasteCategory: result.analysis.wasteCategory,
						messages: nextMessages,
						createdAt,
						updatedAt: Date.now(),
						isPublic: result.chatId.startsWith("public:"),
					},
					userEmail,
				);
				setConversations(updatedList);
			} catch (error) {
				const friendlyMessage = getConversationErrorMessage(error);
				const failedMessages = baseMessages.map((msg) =>
					msg.id === userMsgId
						? { ...msg, failed: true, errorMessage: friendlyMessage }
						: msg,
				);
				setMessages(failedMessages);

				if (isAuthExpiredError(error)) {
					clearLocalSession();
					setConversationBanner({
						type: "expired-session",
						message: "Your session has expired. Please sign in again to continue.",
					});
				} else if (isConversationUnavailableError(error)) {
					setConversationBanner({
						type: "expired-chat",
						message: friendlyMessage,
					});
				}

				toast.error("Couldn't send message", friendlyMessage, "chat-send-error");
			} finally {
				inFlightRef.current = false;
				setIsSending(false);
				setPendingSuggestion(null);
			}
		},
		[
			activeChatId,
			activeCreatedAt,
			activeTitle,
			clearAudio,
			clearImage,
			clearLocalSession,
			imagePreviewUrl,
			messages,
			toast,
			userEmail,
		],
	);

	const handleComposerSubmit = useCallback(() => {
		void submitPayload({
			text: draft,
			imageFile,
			audioFile: audioBlob,
			audioFileName,
			fromComposer: true,
		});
	}, [draft, imageFile, audioBlob, audioFileName, submitPayload]);

	const handleSuggestionClick = useCallback(
		(text: string) => {
			if (inFlightRef.current) return;
			setPendingSuggestion(text);
			void submitPayload({
				text,
				imageFile: null,
				audioFile: null,
				audioFileName: null,
				fromComposer: false,
			});
		},
		[submitPayload],
	);

	const handleRetryMessage = useCallback(
		async (messageId: string) => {
			if (inFlightRef.current) return;
			const snapshot = retryPayloadsRef.current.get(messageId);
			const targetMessage = messages.find((m) => m.id === messageId);
			if (!targetMessage) return;

			inFlightRef.current = true;
			setIsSending(true);
			setRetryingMessageId(messageId);
			setConversationBanner(null);

			setMessages((prev) =>
				prev.map((msg) =>
					msg.id === messageId
						? { ...msg, failed: false, errorMessage: undefined }
						: msg,
				),
			);

			const isInitial = snapshot?.isInitial ?? !activeChatId;
			const requestPayload: ConversationInputPayload = {
				text: snapshot ? snapshot.text || undefined : targetMessage.content,
				imageFile: snapshot?.imageFile ?? null,
				audioFile: snapshot?.audioFile ?? null,
				audioFileName: snapshot?.audioFileName ?? undefined,
			};

			try {
				const result = isInitial || !activeChatId
					? await startConversation(requestPayload)
					: await sendConversationMessage(activeChatId, requestPayload);

				retryPayloadsRef.current.delete(messageId);

				const assistantMessage: ChatMessage = {
					id: createMessageId("assistant"),
					role: "assistant",
					content: result.analysis.content,
					analysis: result.analysis,
					timestamp: new Date().toISOString(),
				};

				const clearedMessages = messages.map((msg) =>
					msg.id === messageId
						? { ...msg, failed: false, errorMessage: undefined }
						: msg,
				);
				const nextMessages = [...clearedMessages, assistantMessage];
				const resolvedTitle =
					activeTitle ||
					deriveConversationTitle(
						requestPayload.text ||
							result.analysis.wasteCategory ||
							"Item analysis",
					);
				const createdAt = activeCreatedAt || Date.now();

				setActiveChatIdState(result.chatId);
				setActiveTitle(resolvedTitle);
				setActiveCreatedAt(createdAt);
				setMessages(nextMessages);
				setActiveChatId(result.chatId, userEmail);

				const updatedList = upsertStoredConversation(
					{
						chatId: result.chatId,
						title: resolvedTitle,
						preview: deriveConversationPreview(result.analysis),
						wasteCategory: result.analysis.wasteCategory,
						messages: nextMessages,
						createdAt,
						updatedAt: Date.now(),
						isPublic: result.chatId.startsWith("public:"),
					},
					userEmail,
				);
				setConversations(updatedList);
			} catch (error) {
				const friendlyMessage = getConversationErrorMessage(error);
				setMessages((prev) =>
					prev.map((msg) =>
						msg.id === messageId
							? { ...msg, failed: true, errorMessage: friendlyMessage }
							: msg,
					),
				);
				if (isAuthExpiredError(error)) {
					clearLocalSession();
					setConversationBanner({
						type: "expired-session",
						message: "Your session has expired. Please sign in again to continue.",
					});
				}
				toast.error("Retry failed", friendlyMessage, "chat-retry-error");
			} finally {
				inFlightRef.current = false;
				setIsSending(false);
				setRetryingMessageId(null);
			}
		},
		[
			activeChatId,
			activeCreatedAt,
			activeTitle,
			clearLocalSession,
			messages,
			toast,
			userEmail,
		],
	);

	const lastAssistantMessageId = useMemo(() => {
		for (let i = messages.length - 1; i >= 0; i -= 1) {
			if (messages[i].role === "assistant") {
				return messages[i].id;
			}
		}
		return null;
	}, [messages]);

	const isChatEmpty = messages.length === 0 && !isSending;

	return (
		<div className="flex h-[100dvh] w-full overflow-hidden bg-(--page-bg) text-(--page-foreground)">
			<ChatSidebar
				conversations={conversations}
				activeChatId={activeChatId}
				isLoadingHistory={isLoadingHistory}
				historyError={historyError}
				isOpenDesktop={sidebarOpenDesktop}
				isOpenMobile={sidebarOpenMobile}
				onCloseDesktop={() => setSidebarOpenDesktop(false)}
				onCloseMobile={() => setSidebarOpenMobile(false)}
				onNewChat={handleNewChat}
				onSelectChat={handleSelectChat}
				onDeleteChat={handleDeleteChat}
			/>

			<div className="flex min-w-0 flex-1 flex-col bg-(--page-surface)">
				{/* Minimal Chat Header */}
				<header className="relative flex h-16 shrink-0 items-center justify-between gap-3 border-b border-(--page-border) bg-(--page-surface)/95 px-4 backdrop-blur-sm sm:px-6">
					{isSending && (
						<div
							aria-hidden="true"
							className="ww-progress-bar absolute inset-x-0 bottom-0 h-[2.5px]"
						/>
					)}
					<div className="flex min-w-0 items-center gap-2.5">
						{/* Mobile menu button */}
						<button
							type="button"
							onClick={() => setSidebarOpenMobile(true)}
							aria-label="Open chat history"
							className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-xl text-(--page-muted) transition-colors hover:bg-(--page-surface-subtle) hover:text-(--page-foreground) md:hidden"
						>
							<Menu aria-hidden="true" className="size-5" />
						</button>

						{/* Desktop reopen sidebar button */}
						{!sidebarOpenDesktop && (
							<button
								type="button"
								onClick={() => setSidebarOpenDesktop(true)}
								aria-label="Open sidebar"
								title="Open sidebar"
								className="hidden size-10 shrink-0 cursor-pointer items-center justify-center rounded-xl text-(--page-muted) transition-colors hover:bg-(--page-surface-subtle) hover:text-(--page-foreground) md:inline-flex"
							>
								<PanelLeftOpen aria-hidden="true" className="size-5" />
							</button>
						)}

						<div className="flex min-w-0 items-center gap-2.5">
							{!sidebarOpenDesktop && (
								<span className="hidden size-7 shrink-0 items-center justify-center rounded-lg bg-(--page-accent) text-(--page-accent-foreground) md:inline-flex">
									<Leaf aria-hidden="true" className="size-4" />
								</span>
							)}
							<h1 className="truncate text-base font-semibold text-(--page-foreground) sm:text-[17px]">
								{activeTitle || "WasteWise"}
							</h1>
						</div>
					</div>

					<div className="flex shrink-0 items-center gap-2.5">
						<button
							type="button"
							onClick={handleNewChat}
							aria-label="Start new chat"
							title="New chat"
							className={`inline-flex h-9.5 cursor-pointer items-center gap-2 rounded-xl border border-(--page-border) bg-(--page-surface) px-3 text-sm font-medium text-(--page-muted) transition-colors hover:bg-(--page-chip) hover:text-(--page-foreground) active:scale-95 ${
								sidebarOpenDesktop ? "md:hidden" : ""
							}`}
						>
							<SquarePen aria-hidden="true" className="size-4" />
							<span className="hidden sm:inline">New Chat</span>
						</button>

						<ThemeToggle className="size-9.5 rounded-xl" />

						{isAuthenticated ? (
							<UserMenu compact />
						) : (
							<Link
								href="/auth/signin"
								className="inline-flex h-9.5 items-center gap-1.5 rounded-xl border border-(--page-border) bg-(--page-surface) px-3.5 text-sm font-medium text-(--page-foreground) transition-colors hover:bg-(--page-chip)"
							>
								<LogIn aria-hidden="true" className="size-4 text-(--page-accent-text)" />
								<span>Sign in</span>
							</Link>
						)}
					</div>
				</header>

				{/* Scrollable Messages Area */}
				<main className="ww-scrollbar min-h-0 flex-1 overflow-y-auto">
					{isChatEmpty ? (
						<div className="mx-auto flex min-h-full w-full max-w-4xl flex-col items-center justify-center px-5 py-12 sm:px-8">
							<div className="mb-6 flex size-15 items-center justify-center rounded-2xl border border-(--page-accent)/25 bg-(--page-chip) text-(--page-accent-text)">
								<Leaf aria-hidden="true" className="size-7.5" strokeWidth={1.8} />
							</div>

							<h2 className="max-w-2xl text-center text-3xl leading-[1.14] font-semibold tracking-tight text-(--page-foreground) sm:text-4xl lg:text-[2.75rem]">
								Let&apos;s make better choices for our planet.
							</h2>
							<p className="mt-3.5 max-w-xl text-center text-base leading-7 text-(--page-soft) sm:text-lg">
								Ask me about recycling, disposal, repairing, or reusing everyday
								items — with text, a photo, or your voice.
							</p>

							<div className="mt-10 grid w-full max-w-3xl gap-3 sm:grid-cols-2">
								{STARTER_SUGGESTIONS.map(({ text, icon: Icon }) => {
									const isThisPending = pendingSuggestion === text;
									return (
										<button
											key={text}
											type="button"
											disabled={isSending}
											aria-busy={isThisPending || undefined}
											onClick={() => handleSuggestionClick(text)}
											className="group flex cursor-pointer items-center gap-3.5 rounded-2xl border border-(--page-border) bg-(--page-bg) px-4.5 py-4 text-left text-[15.5px] font-medium text-(--page-foreground) transition-all hover:border-(--page-accent)/50 hover:bg-(--page-chip) active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--page-accent) disabled:cursor-not-allowed disabled:opacity-55"
										>
											<span className="flex size-9.5 shrink-0 items-center justify-center rounded-xl bg-(--page-surface) text-(--page-accent-text) transition-colors group-hover:bg-(--page-accent) group-hover:text-(--page-accent-foreground)">
												{isThisPending ? (
													<Loader2 aria-hidden="true" className="size-4.5 animate-spin" />
												) : (
													<Icon aria-hidden="true" className="size-4.5" />
												)}
											</span>
											<span className="min-w-0 flex-1 leading-5.5">{text}</span>
											<ArrowUpRight
												aria-hidden="true"
												className="size-4 shrink-0 text-(--page-faint) opacity-0 transition-opacity group-hover:opacity-100"
											/>
										</button>
									);
								})}
							</div>
						</div>
					) : (
						<div className="mx-auto w-full max-w-4xl space-y-7 px-5 py-7 sm:px-8 sm:py-8">
							{messages.map((message) => (
								<ChatMessageRow
									key={message.id}
									message={message}
									isLatestAssistantMessage={
										message.id === lastAssistantMessageId
									}
									disabledFollowUps={
										isSending ||
										conversationBanner?.type === "expired-session"
									}
									pendingSuggestion={pendingSuggestion}
									isRetrying={retryingMessageId === message.id}
									onSelectFollowUp={handleSuggestionClick}
									onRetryMessage={(id) => void handleRetryMessage(id)}
								/>
							))}

							{isSending && !retryingMessageId && (
								<PendingAiMessage
									hasAudio={sendingMeta.hasAudio}
									hasImage={sendingMeta.hasImage}
								/>
							)}

							<div ref={messagesEndRef} />
						</div>
					)}
				</main>

				{/* Inline persistent error/session banner */}
				{conversationBanner && (
					<div className="shrink-0 px-5 pt-2 sm:px-8">
						<div
							role="alert"
							className={`mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
								conversationBanner.type === "expired-session"
									? "border-(--page-danger-border) bg-(--page-danger-bg) text-(--page-danger-text)"
									: "border-(--page-warning-border) bg-(--page-warning-bg) text-(--page-warning-text)"
							}`}
						>
							<span className="flex items-center gap-2">
								<AlertCircle aria-hidden="true" className="size-4.5 shrink-0" />
								<span>{conversationBanner.message}</span>
							</span>
							{conversationBanner.type === "expired-session" ? (
								<Link
									href="/auth/signin"
									className="inline-flex items-center gap-1.5 rounded-lg bg-(--page-surface) px-3 py-1.5 text-sm font-semibold text-(--page-foreground) transition-colors hover:bg-(--page-chip)"
								>
									<LogIn aria-hidden="true" className="size-4" />
									Sign in
								</Link>
							) : (
								<button
									type="button"
									onClick={handleNewChat}
									className="cursor-pointer rounded-lg bg-(--page-surface) px-3 py-1.5 text-sm font-semibold text-(--page-foreground) transition-colors hover:bg-(--page-chip)"
								>
									New chat
								</button>
							)}
						</div>
					</div>
				)}

				{/* Bottom Composer */}
				<div className="shrink-0 bg-(--page-surface) px-4 pt-2 pb-[max(0.85rem,env(safe-area-inset-bottom))] sm:px-8 sm:pb-5">
					<div className="mx-auto max-w-4xl space-y-2">
						<ChatComposer
							value={draft}
							imageFile={imageFile}
							imagePreviewUrl={imagePreviewUrl}
							audioBlob={audioBlob}
							audioPreviewUrl={audioPreviewUrl}
							audioFileName={audioFileName}
							isRecording={isRecording}
							recordingSeconds={recordingSeconds}
							isSending={isSending}
							isProcessingImage={isProcessingImage}
							disabled={conversationBanner?.type === "expired-session"}
							onChange={setDraft}
							onSubmit={handleComposerSubmit}
							onImageSelect={handleImageSelect}
							onAudioSelect={handleAudioSelect}
							onClearImage={clearImage}
							onClearAudio={clearAudio}
							onToggleRecording={handleToggleRecording}
						/>
						<p className="text-center text-xs text-(--page-faint)">
							AI guidance is informational — always verify hazardous waste rules with your local facility.
						</p>
					</div>
				</div>
			</div>
		</div>
	);
}
