"use client";

import { useEffect, useState } from "react";
import {
	AlertCircle,
	Image as ImageIcon,
	Leaf,
	Mic,
	RefreshCw,
} from "lucide-react";
import { StructuredAiResponse } from "@/components/chat/structured-ai-response";
import { normalizeAnalysis } from "@/lib/api/conversation";
import type { ChatMessage } from "@/lib/storage/conversations";

interface ChatMessageRowProps {
	message: ChatMessage;
	isLatestAssistantMessage?: boolean;
	disabledFollowUps?: boolean;
	pendingSuggestion?: string | null;
	isRetrying?: boolean;
	onSelectFollowUp?: (question: string) => void;
	onRetryMessage?: (messageId: string) => void;
}

function formatMessageTime(iso: string): string {
	try {
		return new Date(iso).toLocaleTimeString([], {
			hour: "2-digit",
			minute: "2-digit",
		});
	} catch {
		return "";
	}
}

export function ChatMessageRow({
	message,
	isLatestAssistantMessage = false,
	disabledFollowUps = false,
	pendingSuggestion = null,
	isRetrying = false,
	onSelectFollowUp,
	onRetryMessage,
}: ChatMessageRowProps) {
	if (message.role === "user") {
		return (
			<div className="ww-message-in flex justify-end">
				<div className="max-w-[90%] space-y-2 sm:max-w-[78%]">
					<div
						className={`rounded-2xl rounded-br-md border px-4.5 py-3 text-base leading-7 sm:text-[17px] ${
							message.failed
								? "border-(--page-danger-border) bg-(--page-danger-bg) text-(--page-foreground)"
								: "border-(--page-user-msg-border) bg-(--page-user-msg) text-(--page-foreground)"
						}`}
					>
						{message.imagePreviewUrl && (
							<div className="mb-2.5 overflow-hidden rounded-xl border border-(--page-border)/70">
								{/* eslint-disable-next-line @next/next/no-img-element */}
								<img
									src={message.imagePreviewUrl}
									alt={message.imageName || "Attached item photo"}
									className="max-h-72 w-auto max-w-full rounded-xl object-cover"
								/>
							</div>
						)}

						{!message.imagePreviewUrl && message.imageName && (
							<div className="mb-2 inline-flex max-w-full items-center gap-2 rounded-lg border border-(--page-border) bg-(--page-surface)/80 px-3 py-1.5 text-sm text-(--page-muted)">
								<ImageIcon aria-hidden="true" className="size-4 shrink-0" />
								<span className="truncate">{message.imageName}</span>
							</div>
						)}

						{message.hasAudio && (
							<div className="mb-2 inline-flex items-center gap-2 rounded-lg border border-(--page-border) bg-(--page-surface)/80 px-3 py-1.5 text-sm text-(--page-muted)">
								<Mic aria-hidden="true" className="size-4 shrink-0 text-(--page-accent-text)" />
								<span>{message.audioLabel || "Voice message"}</span>
							</div>
						)}

						{message.content && (
							<p className="whitespace-pre-wrap break-words">
								{message.content}
							</p>
						)}
					</div>

					<div className="flex items-center justify-end gap-2 px-1 text-xs text-(--page-faint)">
						{message.failed ? (
							<div className="flex flex-wrap items-center justify-end gap-2.5 text-(--page-danger-text)">
								<span className="inline-flex items-center gap-1.5">
									<AlertCircle aria-hidden="true" className="size-3.5" />
									{message.errorMessage || "Failed to send"}
								</span>
								{onRetryMessage && (
									<button
										type="button"
										disabled={isRetrying}
										aria-busy={isRetrying || undefined}
										onClick={() => onRetryMessage(message.id)}
										className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-(--page-danger-border) bg-(--page-surface) px-2.5 py-1 text-xs font-semibold text-(--page-danger-text) transition-colors hover:bg-(--page-danger-bg) disabled:opacity-55"
									>
										<RefreshCw
											aria-hidden="true"
											className={`size-3.5 ${isRetrying ? "animate-spin" : ""}`}
										/>
										{isRetrying ? "Retrying…" : "Retry"}
									</button>
								)}
							</div>
						) : (
							<span>{formatMessageTime(message.timestamp)}</span>
						)}
					</div>
				</div>
			</div>
		);
	}

	const analysis = message.analysis ?? normalizeAnalysis(message.content);

	return (
		<div className="ww-message-in flex items-start gap-3.5">
			<span
				aria-hidden="true"
				className="mt-1 flex size-8.5 shrink-0 items-center justify-center rounded-full border border-(--page-accent)/25 bg-(--page-chip) text-(--page-accent-text)"
			>
				<Leaf className="size-4.5" />
			</span>
			<div className="min-w-0 flex-1 space-y-2 pt-0.5">
				<StructuredAiResponse
					analysis={analysis}
					isLatestAssistantMessage={isLatestAssistantMessage}
					disabledFollowUps={disabledFollowUps}
					pendingSuggestion={pendingSuggestion}
					onSelectFollowUp={onSelectFollowUp}
				/>
				<p className="text-xs text-(--page-faint)">
					{formatMessageTime(message.timestamp)}
				</p>
			</div>
		</div>
	);
}

const LOADING_PHASES = [
	"Analyzing your item...",
	"Finding the best disposal options...",
	"Checking safety precautions...",
	"Preparing recommendations...",
];

const AUDIO_LOADING_PHASES = [
	"Transcribing your voice note...",
	"Analyzing your item...",
	"Preparing recommendations...",
];

export function PendingAiMessage({
	hasAudio = false,
	hasImage = false,
}: {
	hasAudio?: boolean;
	hasImage?: boolean;
}) {
	const phases = hasAudio
		? AUDIO_LOADING_PHASES
		: hasImage
			? ["Inspecting your photo...", ...LOADING_PHASES]
			: LOADING_PHASES;
	const [phaseIndex, setPhaseIndex] = useState(0);

	useEffect(() => {
		const timer = window.setInterval(() => {
			setPhaseIndex((prev) => (prev + 1) % phases.length);
		}, 2400);
		return () => window.clearInterval(timer);
	}, [phases.length]);

	return (
		<div
			role="status"
			aria-live="polite"
			className="ww-message-in flex items-start gap-3.5"
		>
			<span
				aria-hidden="true"
				className="mt-0.5 flex size-8.5 shrink-0 items-center justify-center rounded-full border border-(--page-accent)/30 bg-(--page-chip) text-(--page-accent-text)"
			>
				<Leaf className="size-4.5 animate-pulse" />
			</span>
			<div className="inline-flex items-center gap-3 rounded-2xl border border-(--page-border) bg-(--page-surface-subtle) px-4.5 py-3 text-[15.5px] font-medium text-(--page-foreground)">
				<span className="inline-flex items-center gap-1.5" aria-hidden="true">
					<span className="ww-dot-1 size-2 rounded-full bg-(--page-accent)" />
					<span className="ww-dot-2 size-2 rounded-full bg-(--page-accent)" />
					<span className="ww-dot-3 size-2 rounded-full bg-(--page-accent)" />
				</span>
				<span>{phases[phaseIndex]}</span>
			</div>
		</div>
	);
}
