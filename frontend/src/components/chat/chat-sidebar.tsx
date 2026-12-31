"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
	Check,
	HeartHandshake,
	Leaf,
	Loader2,
	LogOut,
	MessageSquare,
	PanelLeftClose,
	Plus,
	Search,
	Settings,
	Trash2,
	Users,
	X,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { ThemeToggle } from "@/components/theme-toggle";
import { getRoleLabel } from "@/lib/api/auth";
import type { StoredConversation } from "@/lib/storage/conversations";

interface ChatSidebarProps {
	conversations: StoredConversation[];
	activeChatId: string | null;
	isLoadingHistory: boolean;
	historyError: string | null;
	isOpenDesktop: boolean;
	isOpenMobile: boolean;
	onCloseDesktop: () => void;
	onCloseMobile: () => void;
	onNewChat: () => void;
	onSelectChat: (chatId: string) => void;
	onDeleteChat: (chatId: string) => void;
}

function getDateGroup(timestamp: number): string {
	const now = new Date();
	const startOfToday = new Date(
		now.getFullYear(),
		now.getMonth(),
		now.getDate(),
	).getTime();
	const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
	const startOfLastWeek = startOfToday - 7 * 24 * 60 * 60 * 1000;

	if (timestamp >= startOfToday) return "Today";
	if (timestamp >= startOfYesterday) return "Yesterday";
	if (timestamp >= startOfLastWeek) return "Previous 7 days";
	return "Earlier";
}

function getUserInitials(name?: string): string {
	if (!name) return "U";
	const parts = name.trim().split(/\s+/).filter(Boolean);
	if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
	return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

export function ChatSidebar({
	conversations,
	activeChatId,
	isLoadingHistory,
	historyError,
	isOpenDesktop,
	isOpenMobile,
	onCloseDesktop,
	onCloseMobile,
	onNewChat,
	onSelectChat,
	onDeleteChat,
}: ChatSidebarProps) {
	const { user, role, isAuthenticated, canCreateEmployees, logout } = useAuth();
	const canAccessTeam = canCreateEmployees;
	const showHistoryList = !isAuthenticated || role === "user";
	const [searchQuery, setSearchQuery] = useState("");
	const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
	const [deletingId, setDeletingId] = useState<string | null>(null);
	const [isSigningOut, setIsSigningOut] = useState(false);

	useEffect(() => {
		if (!isOpenMobile) return;
		function onKeyDown(event: KeyboardEvent) {
			if (event.key === "Escape") {
				onCloseMobile();
			}
		}
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [isOpenMobile, onCloseMobile]);

	const groupedConversations = useMemo(() => {
		const query = searchQuery.trim().toLowerCase();
		const filtered = query
			? conversations.filter(
					(c) =>
						c.title.toLowerCase().includes(query) ||
						c.preview.toLowerCase().includes(query) ||
						(c.wasteCategory?.toLowerCase().includes(query) ?? false),
				)
			: conversations;

		const groups: Array<{ label: string; items: StoredConversation[] }> = [];
		const map = new Map<string, StoredConversation[]>();

		for (const item of filtered) {
			const label = getDateGroup(item.updatedAt);
			const existing = map.get(label);
			if (existing) {
				existing.push(item);
			} else {
				const list = [item];
				map.set(label, list);
				groups.push({ label, items: list });
			}
		}
		return groups;
	}, [conversations, searchQuery]);

	async function handleLogout() {
		if (isSigningOut) return;
		setIsSigningOut(true);
		try {
			await logout();
		} finally {
			setIsSigningOut(false);
		}
	}

	function handleConfirmDelete(chatId: string) {
		if (deletingId) return;
		setDeletingId(chatId);
		onDeleteChat(chatId);
		setConfirmDeleteId(null);
		setDeletingId(null);
	}

	const sidebarBody = (
		<div className="flex h-full flex-col bg-(--page-sidebar-bg) text-(--page-foreground)">
			{/* Brand & Collapse */}
			<div className="flex h-16 shrink-0 items-center justify-between px-4">
				<Link
					href="/"
					className="flex items-center gap-2.5 rounded-xl px-1 py-1 outline-none focus-visible:ring-2 focus-visible:ring-(--page-accent)"
				>
					<span className="flex size-8.5 items-center justify-center rounded-xl bg-(--page-accent) text-(--page-accent-foreground)">
						<Leaf aria-hidden="true" className="size-4.5" />
					</span>
					<span className="text-[17px] font-semibold tracking-tight text-(--page-foreground)">
						WasteWise
					</span>
				</Link>

				<button
					type="button"
					onClick={isOpenMobile ? onCloseMobile : onCloseDesktop}
					aria-label="Close sidebar"
					title="Close sidebar"
					className="inline-flex size-9 cursor-pointer items-center justify-center rounded-lg text-(--page-muted) transition-colors hover:bg-(--page-chip) hover:text-(--page-foreground) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--page-accent)"
				>
					{isOpenMobile ? (
						<X aria-hidden="true" className="size-5" />
					) : (
						<PanelLeftClose aria-hidden="true" className="size-[19px]" />
					)}
				</button>
			</div>

			{/* New Chat + Search */}
			<div className="shrink-0 space-y-2.5 px-3.5 pb-3.5">
				<button
					type="button"
					onClick={() => {
						onNewChat();
						onCloseMobile();
					}}
					className="flex h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl border border-(--page-border) bg-(--page-surface) px-3.5 text-[15px] font-semibold text-(--page-foreground) transition-all hover:border-(--page-accent)/50 hover:bg-(--page-chip) active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--page-accent)"
				>
					<Plus aria-hidden="true" className="size-4.5 text-(--page-accent-text)" />
					<span>New Chat</span>
				</button>

				{conversations.length > 0 && (
					<div className="relative">
						<Search
							aria-hidden="true"
							className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-(--page-faint)"
						/>
						<label htmlFor="sidebar-chat-search" className="sr-only">
							Search chat history
						</label>
						<input
							id="sidebar-chat-search"
							type="search"
							value={searchQuery}
							onChange={(event) => setSearchQuery(event.target.value)}
							placeholder="Search conversations…"
							className="h-10 w-full rounded-xl border border-transparent bg-(--page-surface)/85 pr-3 pl-9.5 text-sm text-(--page-foreground) placeholder:text-(--page-faint) outline-none transition-colors focus:border-(--page-accent)/45 focus:bg-(--page-surface)"
						/>
					</div>
				)}
			</div>

			{/* Conversation List (hidden for employees & admins) */}
			<div className="ww-scrollbar min-h-0 flex-1 overflow-y-auto px-3 pb-3">
				{!showHistoryList ? (
					<div className="space-y-2 px-2 py-4 text-sm text-(--page-soft)">
						<p className="font-medium text-(--page-foreground)">
							Staff session
						</p>
						<p className="text-xs leading-5 text-(--page-faint)">
							Personal chat history is only shown for user accounts. Use the links below to return to your workspace.
						</p>
					</div>
				) : isLoadingHistory ? (
					<div className="space-y-2.5 px-1 py-2" aria-label="Loading chat history">
						<div className="h-3.5 w-20 animate-pulse rounded bg-(--page-border)" />
						<div className="h-10 w-full animate-pulse rounded-xl bg-(--page-surface)" />
						<div className="h-10 w-5/6 animate-pulse rounded-xl bg-(--page-surface)" />
						<div className="h-10 w-4/5 animate-pulse rounded-xl bg-(--page-surface)" />
					</div>
				) : historyError ? (
					<p className="px-3 py-4 text-sm leading-5.5 text-(--page-danger-text)">
						{historyError}
					</p>
				) : groupedConversations.length === 0 ? (
					<div className="px-3 py-10 text-center">
						<MessageSquare
							aria-hidden="true"
							className="mx-auto size-6 text-(--page-faint)"
						/>
						<p className="mt-2.5 text-[15px] font-medium text-(--page-muted)">
							{searchQuery.trim()
								? "No matching chats"
								: "No conversations yet"}
						</p>
						<p className="mt-1 text-sm text-(--page-faint)">
							{searchQuery.trim()
								? "Try a different keyword."
								: "Ask about an item to get started."}
						</p>
					</div>
				) : (
					<div className="space-y-5">
						{groupedConversations.map((group) => (
							<section key={group.label} aria-label={group.label}>
								<h2 className="mb-1.5 px-2.5 text-xs font-semibold tracking-wider text-(--page-faint) uppercase">
									{group.label}
								</h2>
								<ul className="space-y-1">
									{group.items.map((item) => {
										const isActive = item.chatId === activeChatId;
										const isConfirming = confirmDeleteId === item.chatId;

										return (
											<li key={item.chatId} className="group relative">
												{isConfirming ? (
													<div className="flex items-center justify-between gap-2 rounded-xl border border-(--page-danger-border) bg-(--page-danger-bg) px-3 py-2 text-sm">
														<span className="truncate font-medium text-(--page-danger-text)">
															Delete chat?
														</span>
														<div className="flex shrink-0 items-center gap-1.5">
															<button
																type="button"
																disabled={deletingId === item.chatId}
																onClick={() => handleConfirmDelete(item.chatId)}
																aria-label="Confirm delete conversation"
																className="inline-flex size-7 cursor-pointer items-center justify-center rounded-lg bg-destructive text-white hover:opacity-90 disabled:opacity-50"
															>
																{deletingId === item.chatId ? (
																	<Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
																) : (
																	<Check aria-hidden="true" className="size-4" />
																)}
															</button>
															<button
																type="button"
																onClick={() => setConfirmDeleteId(null)}
																aria-label="Cancel delete"
																className="inline-flex size-7 cursor-pointer items-center justify-center rounded-lg bg-(--page-surface) text-(--page-muted) hover:text-(--page-foreground)"
															>
																<X aria-hidden="true" className="size-4" />
															</button>
														</div>
													</div>
												) : (
													<div
														className={`flex items-center rounded-xl transition-colors ${
															isActive
																? "bg-(--page-chip) text-(--page-accent-text)"
																: "text-(--page-muted) hover:bg-(--page-surface) hover:text-(--page-foreground)"
														}`}
													>
														<button
															type="button"
															onClick={() => {
																onSelectChat(item.chatId);
																onCloseMobile();
															}}
															aria-current={isActive ? "true" : undefined}
															title={item.title}
															className="min-w-0 flex-1 cursor-pointer truncate px-3 py-2.5 text-left text-[15px] font-medium focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-(--page-accent)"
														>
															{item.title}
														</button>
														<button
															type="button"
															onClick={(event) => {
																event.stopPropagation();
																setConfirmDeleteId(item.chatId);
															}}
															aria-label={`Delete ${item.title}`}
															title="Delete from list"
															className={`mr-1.5 inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-(--page-faint) transition-opacity hover:bg-(--page-danger-bg) hover:text-(--page-danger-text) focus-visible:opacity-100 ${
																isActive
																	? "opacity-80"
																	: "opacity-0 group-hover:opacity-100"
															}`}
														>
															<Trash2 aria-hidden="true" className="size-4" />
														</button>
													</div>
												)}
											</li>
										);
									})}
								</ul>
							</section>
						))}
					</div>
				)}
			</div>

			{/* Honest storage notice */}
			<div className="shrink-0 px-4 py-2 text-xs leading-4.5 text-(--page-faint)">
				{isAuthenticated
					? "History is cached in this browser."
					: "Guest chats stay active for ~30 min."}
			</div>

			{/* Bottom Profile / Auth & Theme */}
			<div className="shrink-0 space-y-2.5 border-t border-(--page-border) p-3.5">
				{isAuthenticated && user ? (
					<>
						<div className="flex items-center gap-2.5">
							<Link
								href="/profile"
								onClick={onCloseMobile}
								className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1.5 transition-colors hover:bg-(--page-surface)"
							>
								<span className="flex size-9.5 shrink-0 items-center justify-center rounded-full bg-(--page-accent) text-sm font-semibold text-(--page-accent-foreground)">
									{getUserInitials(user.name)}
								</span>
								<div className="min-w-0 flex-1">
									<div className="flex items-center gap-1.5">
										<p className="truncate text-[15px] font-semibold text-(--page-foreground)">
											{user.name}
										</p>
										{role && role !== "user" && (
											<span className="shrink-0 rounded-full bg-(--page-chip) px-2 py-0.5 text-[10px] font-semibold text-(--page-accent-text)">
												{getRoleLabel(role, user.department)}
											</span>
										)}
									</div>
									<p className="truncate text-xs text-(--page-faint)">
										{user.email}
									</p>
								</div>
							</Link>
							<ThemeToggle className="size-9.5 rounded-xl" />
						</div>

						<div className="flex items-center gap-2">
							<Link
								href="/donations"
								onClick={onCloseMobile}
								className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-(--page-border) bg-(--page-surface) px-2.5 text-xs font-medium text-(--page-muted) transition-colors hover:bg-(--page-chip) hover:text-(--page-foreground)"
							>
								<HeartHandshake aria-hidden="true" className="size-3.5" />
								<span>Donations</span>
							</Link>
							{canAccessTeam && (
								<Link
									href="/team"
									onClick={onCloseMobile}
									className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-(--page-border) bg-(--page-surface) px-2.5 text-xs font-medium text-(--page-muted) transition-colors hover:bg-(--page-chip) hover:text-(--page-foreground)"
								>
									<Users aria-hidden="true" className="size-3.5" />
									<span>Team</span>
								</Link>
							)}
						</div>

						<div className="flex items-center gap-2">
							<Link
								href="/profile"
								onClick={onCloseMobile}
								className="flex h-9.5 flex-1 items-center justify-center gap-2 rounded-xl border border-(--page-border) bg-(--page-surface) px-3 text-sm font-medium text-(--page-muted) transition-colors hover:bg-(--page-chip) hover:text-(--page-foreground)"
							>
								<Settings aria-hidden="true" className="size-4" />
								<span>Settings</span>
							</Link>
							<button
								type="button"
								disabled={isSigningOut}
								aria-busy={isSigningOut || undefined}
								onClick={() => void handleLogout()}
								className="flex h-9.5 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-(--page-border) bg-(--page-surface) px-3 text-sm font-medium text-(--page-muted) transition-colors hover:border-(--page-danger-border) hover:bg-(--page-danger-bg) hover:text-(--page-danger-text) disabled:cursor-not-allowed disabled:opacity-60"
							>
								{isSigningOut ? (
									<>
										<Loader2 aria-hidden="true" className="size-4 animate-spin" />
										<span>Leaving…</span>
									</>
								) : (
									<>
										<LogOut aria-hidden="true" className="size-4" />
										<span>Log out</span>
									</>
								)}
							</button>
						</div>
					</>
				) : (
					<div className="flex items-center gap-2">
						<Link
							href="/auth/signin"
							onClick={onCloseMobile}
							className="flex h-10 flex-1 items-center justify-center rounded-xl border border-(--page-border) bg-(--page-surface) text-sm font-semibold text-(--page-foreground) transition-colors hover:bg-(--page-chip)"
						>
							Sign in
						</Link>
						<Link
							href="/auth/signup"
							onClick={onCloseMobile}
							className="flex h-10 flex-1 items-center justify-center rounded-xl bg-(--page-accent) text-sm font-semibold text-(--page-accent-foreground) transition-colors hover:bg-(--page-accent-hover)"
						>
							Sign up
						</Link>
						<ThemeToggle className="size-10 rounded-xl" />
					</div>
				)}
			</div>
		</div>
	);

	return (
		<>
			{/* Desktop collapsible sidebar */}
			<aside
				aria-label="Conversation sidebar"
				className={`hidden shrink-0 border-r border-(--page-border) transition-[width,opacity] duration-200 ease-out md:block ${
					isOpenDesktop
						? "w-[288px] opacity-100 xl:w-[304px]"
						: "w-0 overflow-hidden border-r-0 opacity-0"
				}`}
			>
				<div className="h-full w-[288px] xl:w-[304px]">{sidebarBody}</div>
			</aside>

			{/* Mobile slide-out drawer */}
			{isOpenMobile && (
				<div
					className="fixed inset-0 z-50 flex md:hidden"
					role="dialog"
					aria-modal="true"
					aria-label="Conversation history menu"
				>
					<div
						className="fixed inset-0 bg-black/45 backdrop-blur-[2px] transition-opacity"
						onClick={onCloseMobile}
						aria-hidden="true"
					/>
					<div className="relative z-10 h-full w-[300px] max-w-[86vw] border-r border-(--page-border) shadow-xl">
						{sidebarBody}
					</div>
				</div>
			)}
		</>
	);
}
