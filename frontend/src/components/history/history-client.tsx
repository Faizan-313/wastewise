"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
	Check,
	Info,
	MessageSquare,
	Plus,
	Search,
	Trash2,
	X,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { useAppToast } from "@/components/toast-provider";
import { Button, buttonVariants } from "@/components/ui/button";
import {
	deleteStoredConversation,
	loadStoredConversations,
	setActiveChatId,
	type StoredConversation,
} from "@/lib/storage/conversations";

export function HistoryClient() {
	const router = useRouter();
	const toast = useAppToast();
	const { user, status: authStatus } = useAuth();
	const userEmail = user?.email ?? null;

	const [conversations, setConversations] = useState<StoredConversation[]>([]);
	const [isLoading, setIsLoading] = useState(true);
	const [searchQuery, setSearchQuery] = useState("");
	const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

	useEffect(() => {
		if (authStatus === "loading") return;
		const timer = window.setTimeout(() => {
			setConversations(loadStoredConversations(userEmail));
			setIsLoading(false);
		}, 0);
		return () => window.clearTimeout(timer);
	}, [authStatus, userEmail]);

	const filtered = conversations.filter((item) => {
		const q = searchQuery.trim().toLowerCase();
		if (!q) return true;
		return (
			item.title.toLowerCase().includes(q) ||
			item.preview.toLowerCase().includes(q) ||
			(item.wasteCategory?.toLowerCase().includes(q) ?? false)
		);
	});

	function handleOpenConversation(conversation: StoredConversation) {
		setActiveChatId(conversation.chatId, userEmail);
		router.push("/handle-item");
	}

	function handleDelete(chatId: string) {
		const next = deleteStoredConversation(chatId, userEmail);
		setConversations(next);
		setConfirmDeleteId(null);
		toast.info(
			"Conversation removed",
			"Removed from your browser chat list.",
			"history-remove",
		);
	}

	return (
		<div className="mx-auto w-full max-w-5xl space-y-6 px-5 py-10 sm:px-8">
			<div className="flex flex-wrap items-end justify-between gap-4">
				<div className="space-y-1">
					<h1 className="text-3xl font-semibold tracking-tight text-(--page-foreground)">
						Chat History
					</h1>
					<p className="text-[15.5px] text-(--page-soft)">
						Reopen and continue your saved conversations.
					</p>
				</div>

				<Link
					href="/handle-item"
					onClick={() => setActiveChatId(null, userEmail)}
					className={buttonVariants({
						variant: "accent",
						className: "h-10.5 rounded-xl px-5",
					})}
				>
					<Plus aria-hidden="true" className="size-4" />
					New Chat
				</Link>
			</div>

			<div className="flex items-start gap-2.5 rounded-xl border border-(--page-border) bg-(--page-surface) px-3.5 py-3 text-xs leading-5 text-(--page-soft) sm:text-sm">
				<Info
					aria-hidden="true"
					className="mt-0.5 size-4 shrink-0 text-(--page-accent-text)"
				/>
				<p>
					History is currently cached in this browser because server-synced history endpoints (
					<code className="rounded bg-(--page-surface-subtle) px-1 py-0.5 font-mono text-xs">
						GET /api/conversation
					</code>
					) are not yet available on the backend.
				</p>
			</div>

			<div className="relative max-w-sm">
				<Search
					aria-hidden="true"
					className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-(--page-faint)"
				/>
				<label htmlFor="history-search" className="sr-only">
					Search conversations
				</label>
				<input
					id="history-search"
					type="search"
					value={searchQuery}
					onChange={(event) => setSearchQuery(event.target.value)}
					placeholder="Search conversations…"
					className="h-10 w-full rounded-xl border border-(--page-border) bg-(--page-surface) pr-3 pl-9 text-sm text-(--page-foreground) placeholder:text-(--page-faint) outline-none focus-visible:border-(--page-accent) focus-visible:ring-2 focus-visible:ring-(--page-accent)/20"
				/>
			</div>

			{isLoading ? (
				<div className="space-y-3" aria-label="Loading conversations">
					<div className="h-20 animate-pulse rounded-xl border border-(--page-border) bg-(--page-surface)" />
					<div className="h-20 animate-pulse rounded-xl border border-(--page-border) bg-(--page-surface)" />
					<div className="h-20 animate-pulse rounded-xl border border-(--page-border) bg-(--page-surface)" />
				</div>
			) : filtered.length === 0 ? (
				<div className="rounded-2xl border border-(--page-border) bg-(--page-surface) px-6 py-12 text-center">
					<MessageSquare
						aria-hidden="true"
						className="mx-auto size-6 text-(--page-faint)"
					/>
					<p className="mt-3 text-sm font-semibold text-(--page-foreground)">
						{searchQuery.trim() ? "No matching conversations" : "No conversations yet"}
					</p>
					<p className="mt-1 text-sm text-(--page-soft)">
						{searchQuery.trim()
							? "Try a different keyword."
							: "Start a conversation to get waste guidance."}
					</p>
					<Link
						href="/handle-item"
						className={buttonVariants({
							variant: "outline",
							size: "sm",
							className: "mt-4 rounded-xl",
						})}
					>
						Open chat
					</Link>
				</div>
			) : (
				<ul className="divide-y divide-(--page-border) overflow-hidden rounded-2xl border border-(--page-border) bg-(--page-surface)">
					{filtered.map((conversation) => (
						<li
							key={conversation.chatId}
							className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-(--page-bg)"
						>
							<button
								type="button"
								onClick={() => handleOpenConversation(conversation)}
								className="min-w-0 flex-1 cursor-pointer text-left"
							>
								<div className="flex items-center gap-2">
									<span className="truncate text-sm font-semibold text-(--page-foreground)">
										{conversation.title}
									</span>
									{conversation.wasteCategory && (
										<span className="hidden shrink-0 rounded-full bg-(--page-chip) px-2 py-0.5 text-[11px] font-medium text-(--page-accent-text) sm:inline">
											{conversation.wasteCategory}
										</span>
									)}
								</div>
								<p className="mt-0.5 truncate text-xs text-(--page-soft)">
									{conversation.preview} ·{" "}
									{new Date(conversation.updatedAt).toLocaleDateString()}
								</p>
							</button>

							<div className="flex shrink-0 items-center gap-1.5">
								{confirmDeleteId === conversation.chatId ? (
									<>
										<Button
											type="button"
											variant="destructive"
											size="sm"
											onClick={() => handleDelete(conversation.chatId)}
											className="h-8 rounded-lg px-2.5 text-xs"
										>
											<Check aria-hidden="true" className="size-3.5" />
											Remove
										</Button>
										<Button
											type="button"
											variant="ghost"
											size="icon-sm"
											aria-label="Cancel delete"
											onClick={() => setConfirmDeleteId(null)}
										>
											<X aria-hidden="true" className="size-3.5" />
										</Button>
									</>
								) : (
									<Button
										type="button"
										variant="ghost"
										size="icon-sm"
										aria-label={`Remove ${conversation.title}`}
										onClick={() => setConfirmDeleteId(conversation.chatId)}
										className="text-(--page-faint) hover:bg-(--page-danger-bg) hover:text-(--page-danger-text)"
									>
										<Trash2 aria-hidden="true" className="size-4" />
									</Button>
								)}
							</div>
						</li>
					))}
				</ul>
			)}
		</div>
	);
}
