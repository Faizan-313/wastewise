"use client";

import {
	useEffect,
	useRef,
	useState,
	type ChangeEvent,
	type FormEvent,
	type KeyboardEvent,
} from "react";
import {
	ArrowUp,
	ImagePlus,
	Loader2,
	Mic,
	Plus,
	Square,
	Upload,
	X,
} from "lucide-react";

interface ChatComposerProps {
	value: string;
	imageFile: File | null;
	imagePreviewUrl: string | null;
	audioBlob: File | Blob | null;
	audioPreviewUrl: string | null;
	audioFileName: string | null;
	isRecording: boolean;
	recordingSeconds: number;
	isSending: boolean;
	isProcessingImage?: boolean;
	disabled?: boolean;
	placeholder?: string;
	onChange: (value: string) => void;
	onSubmit: () => void;
	onImageSelect: (file: File) => void;
	onAudioSelect: (file: File) => void;
	onClearImage: () => void;
	onClearAudio: () => void;
	onToggleRecording: () => void;
}

function formatDuration(seconds: number): string {
	const mins = Math.floor(seconds / 60);
	const secs = seconds % 60;
	return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function ChatComposer({
	value,
	imageFile,
	imagePreviewUrl,
	audioBlob,
	audioPreviewUrl,
	audioFileName,
	isRecording,
	recordingSeconds,
	isSending,
	isProcessingImage = false,
	disabled = false,
	placeholder = "Ask about recycling, disposal, repairing, or reusing an item...",
	onChange,
	onSubmit,
	onImageSelect,
	onAudioSelect,
	onClearImage,
	onClearAudio,
	onToggleRecording,
}: ChatComposerProps) {
	const [menuOpen, setMenuOpen] = useState(false);
	const menuRef = useRef<HTMLDivElement | null>(null);
	const textareaRef = useRef<HTMLTextAreaElement | null>(null);
	const imageInputRef = useRef<HTMLInputElement | null>(null);
	const audioInputRef = useRef<HTMLInputElement | null>(null);

	useEffect(() => {
		const el = textareaRef.current;
		if (!el) return;
		el.style.height = "auto";
		const nextHeight = Math.min(Math.max(el.scrollHeight, 32), 180);
		el.style.height = `${nextHeight}px`;
	}, [value]);

	useEffect(() => {
		if (!menuOpen) return;
		function handleOutside(event: MouseEvent) {
			if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
				setMenuOpen(false);
			}
		}
		function handleEsc(event: KeyboardEvent | globalThis.KeyboardEvent) {
			if (event.key === "Escape") {
				setMenuOpen(false);
			}
		}
		document.addEventListener("mousedown", handleOutside);
		window.addEventListener("keydown", handleEsc);
		return () => {
			document.removeEventListener("mousedown", handleOutside);
			window.removeEventListener("keydown", handleEsc);
		};
	}, [menuOpen]);

	const hasAttachment = Boolean(imageFile || audioBlob);
	const canSubmit =
		!disabled &&
		!isSending &&
		!isRecording &&
		(value.trim().length > 0 || hasAttachment);

	function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!canSubmit) return;
		setMenuOpen(false);
		onSubmit();
		textareaRef.current?.focus();
	}

	function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
		if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
			event.preventDefault();
			if (canSubmit) {
				setMenuOpen(false);
				onSubmit();
			}
		}
	}

	function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
		const file = event.target.files?.[0];
		if (file) {
			onImageSelect(file);
		}
		event.target.value = "";
	}

	function handleAudioChange(event: ChangeEvent<HTMLInputElement>) {
		const file = event.target.files?.[0];
		if (file) {
			onAudioSelect(file);
		}
		event.target.value = "";
	}

	return (
		<form
			onSubmit={handleFormSubmit}
			className="relative rounded-2xl border border-(--page-border) bg-(--page-surface) shadow-(--page-card-shadow) transition-colors focus-within:border-(--page-accent)/65 focus-within:ring-3 focus-within:ring-(--page-accent)/15"
		>
			<input
				ref={imageInputRef}
				type="file"
				accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif"
				onChange={handleImageChange}
				disabled={disabled || isSending || isRecording}
				className="sr-only"
				aria-label="Upload image file"
			/>
			<input
				ref={audioInputRef}
				type="file"
				accept="audio/*"
				onChange={handleAudioChange}
				disabled={disabled || isSending || isRecording}
				className="sr-only"
				aria-label="Upload audio file"
			/>

			{(imagePreviewUrl || audioPreviewUrl) && (
				<div className="flex flex-wrap items-center gap-2.5 border-b border-(--page-border) px-4 pt-3 pb-2.5">
					{imagePreviewUrl && (
						<div className="relative flex items-center gap-2.5 rounded-xl border border-(--page-border) bg-(--page-surface-subtle) p-2 pr-3">
							{/* eslint-disable-next-line @next/next/no-img-element */}
							<img
								src={imagePreviewUrl}
								alt={imageFile?.name || "Selected image"}
								className="size-12 rounded-lg object-cover"
							/>
							<div className="max-w-44 min-w-0">
								<p className="truncate text-sm font-medium text-(--page-foreground)">
									{imageFile?.name || "Image"}
								</p>
								<p className="text-xs text-(--page-faint)">
									{isProcessingImage ? (
										<span className="inline-flex items-center gap-1 text-(--page-accent-text)">
											<Loader2 aria-hidden="true" className="size-3 animate-spin" />
											Uploading…
										</span>
									) : imageFile ? (
										imageFile.size / 1024 / 1024 < 0.1
											? `${Math.max(1, Math.round(imageFile.size / 1024))} KB`
											: `${(imageFile.size / 1024 / 1024).toFixed(1)} MB`
									) : null}
								</p>
							</div>
							<button
								type="button"
								onClick={onClearImage}
								aria-label="Remove attached image"
								className="ml-1 inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full bg-(--page-surface) text-(--page-muted) transition-colors hover:bg-(--page-danger-bg) hover:text-(--page-danger-text)"
							>
								<X aria-hidden="true" className="size-4" />
							</button>
						</div>
					)}

					{audioPreviewUrl && (
						<div className="flex max-w-full min-w-0 flex-1 items-center gap-2.5 rounded-xl border border-(--page-border) bg-(--page-surface-subtle) px-3 py-2 sm:max-w-md">
							<audio
								controls
								src={audioPreviewUrl}
								className="h-9 min-w-0 flex-1"
							/>
							<span className="hidden truncate text-xs text-(--page-faint) sm:inline">
								{audioFileName || "Audio"}
							</span>
							<button
								type="button"
								onClick={onClearAudio}
								aria-label="Remove attached audio"
								className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full bg-(--page-surface) text-(--page-muted) transition-colors hover:bg-(--page-danger-bg) hover:text-(--page-danger-text)"
							>
								<X aria-hidden="true" className="size-4" />
							</button>
						</div>
					)}
				</div>
			)}

			{isRecording && (
				<div
					role="status"
					aria-live="polite"
					className="flex items-center justify-between gap-3 border-b border-(--page-danger-border) bg-(--page-danger-bg) px-4 py-2.5 text-sm font-medium text-(--page-danger-text)"
				>
					<span className="flex items-center gap-2.5">
						<span className="size-2.5 animate-pulse rounded-full bg-destructive" />
						Recording voice note… {formatDuration(recordingSeconds)}
					</span>
					<button
						type="button"
						onClick={onToggleRecording}
						className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-destructive px-3 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
					>
						<Square aria-hidden="true" className="size-3 fill-current" />
						Stop recording
					</button>
				</div>
			)}

			<div className="px-4 pt-3.5 pb-1.5">
				<label htmlFor="wastewise-chat-input" className="sr-only">
					Message WasteWise
				</label>
				<textarea
					ref={textareaRef}
					id="wastewise-chat-input"
					rows={1}
					value={value}
					onChange={(event) => onChange(event.target.value)}
					onKeyDown={handleKeyDown}
					disabled={disabled || isRecording}
					placeholder={
						isRecording
							? "Recording audio… tap Stop recording when finished."
							: placeholder
					}
					className="ww-scrollbar block max-h-44 min-h-8 w-full resize-none bg-transparent text-base leading-6.5 text-(--page-foreground) placeholder:text-(--page-faint) outline-none disabled:cursor-not-allowed disabled:opacity-60 sm:text-[17px]"
				/>
			</div>

			<div className="flex items-center justify-between gap-2 px-3 pt-1.5 pb-3">
				{/* Compact expandable attachment/tools menu */}
				<div ref={menuRef} className="relative">
					<button
						type="button"
						onClick={() => setMenuOpen((prev) => !prev)}
						disabled={disabled || isSending}
						aria-label="Add photo or voice input"
						aria-haspopup="menu"
						aria-expanded={menuOpen}
						title="Add photo, voice note, or audio file"
						className={`inline-flex size-10 cursor-pointer items-center justify-center rounded-xl border transition-all active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--page-accent) disabled:cursor-not-allowed disabled:opacity-45 ${
							menuOpen
								? "border-(--page-accent)/50 bg-(--page-chip) text-(--page-accent-text)"
								: "border-(--page-border) bg-(--page-bg) text-(--page-muted) hover:border-(--page-border-strong) hover:bg-(--page-chip) hover:text-(--page-foreground)"
						}`}
					>
						<Plus
							aria-hidden="true"
							className={`size-5 transition-transform duration-150 ${
								menuOpen ? "rotate-45" : ""
							}`}
						/>
					</button>

					{menuOpen && (
						<div
							role="menu"
							aria-label="Attachment and input options"
							className="absolute bottom-12 left-0 z-30 w-64 overflow-hidden rounded-2xl border border-(--page-border) bg-(--page-surface) p-1.5 shadow-lg shadow-black/10 dark:shadow-black/40"
						>
							<button
								type="button"
								role="menuitem"
								disabled={disabled || isSending || isRecording}
								onClick={() => {
									setMenuOpen(false);
									imageInputRef.current?.click();
								}}
								className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-(--page-chip) disabled:opacity-50"
							>
								<span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-(--page-surface-subtle) text-(--page-accent-text)">
									<ImagePlus aria-hidden="true" className="size-4" />
								</span>
								<div className="min-w-0">
									<p className="text-sm font-medium text-(--page-foreground)">
										Upload photo
									</p>
									<p className="text-[11px] text-(--page-faint)">
										JPEG, PNG, WebP · max 10 MB
									</p>
								</div>
							</button>

							<button
								type="button"
								role="menuitem"
								disabled={disabled || isSending}
								onClick={() => {
									setMenuOpen(false);
									onToggleRecording();
								}}
								className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-(--page-chip) disabled:opacity-50"
							>
								<span
									className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${
										isRecording
											? "bg-(--page-danger-bg) text-(--page-danger-text)"
											: "bg-(--page-surface-subtle) text-(--page-accent-text)"
									}`}
								>
									{isRecording ? (
										<Square aria-hidden="true" className="size-3.5 fill-current" />
									) : (
										<Mic aria-hidden="true" className="size-4" />
									)}
								</span>
								<div className="min-w-0">
									<p className="text-sm font-medium text-(--page-foreground)">
										{isRecording ? "Stop recording" : "Record voice note"}
									</p>
									<p className="text-[11px] text-(--page-faint)">
										Transcribe using your microphone
									</p>
								</div>
							</button>

							<button
								type="button"
								role="menuitem"
								disabled={disabled || isSending || isRecording}
								onClick={() => {
									setMenuOpen(false);
									audioInputRef.current?.click();
								}}
								className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-(--page-chip) disabled:opacity-50"
							>
								<span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-(--page-surface-subtle) text-(--page-accent-text)">
									<Upload aria-hidden="true" className="size-4" />
								</span>
								<div className="min-w-0">
									<p className="text-sm font-medium text-(--page-foreground)">
										Upload audio file
									</p>
									<p className="text-[11px] text-(--page-faint)">
										MP3, WAV, OGG, M4A, WebM
									</p>
								</div>
							</button>
						</div>
					)}
				</div>

				<div className="flex items-center gap-3">
					<span className="hidden text-xs text-(--page-faint) md:inline">
						Enter to send · Shift+Enter for newline
					</span>
					<button
						type="submit"
						disabled={!canSubmit}
						aria-busy={isSending || undefined}
						aria-label={isSending ? "Sending message" : "Send message"}
						className="inline-flex h-10.5 min-w-10.5 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-(--page-accent) px-4 text-[15px] font-semibold text-(--page-accent-foreground) transition-all hover:bg-(--page-accent-hover) active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--page-accent) disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100"
					>
						{isSending ? (
							<>
								<Loader2 aria-hidden="true" className="size-4.5 animate-spin" />
								<span className="hidden sm:inline">Sending…</span>
							</>
						) : (
							<>
								<span className="hidden sm:inline">Send</span>
								<ArrowUp aria-hidden="true" className="size-4.5" strokeWidth={2.4} />
							</>
						)}
					</button>
				</div>
			</div>
		</form>
	);
}
