"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
	ChevronDown,
	LayoutDashboard,
	Loader2,
	LogOut,
	Settings,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { getRoleLabel } from "@/lib/api/auth";

function getUserInitials(name?: string): string {
	if (!name) return "U";
	const parts = name.trim().split(/\s+/).filter(Boolean);
	if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
	return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

export function UserMenu({ compact = false }: { compact?: boolean }) {
	const { user, role, isAuthenticated, logout } = useAuth();
	const [open, setOpen] = useState(false);
	const [isSigningOut, setIsSigningOut] = useState(false);
	const containerRef = useRef<HTMLDivElement | null>(null);

	useEffect(() => {
		if (!open) return;
		function handleClickOutside(event: MouseEvent) {
			if (
				containerRef.current &&
				!containerRef.current.contains(event.target as Node)
			) {
				setOpen(false);
			}
		}
		function handleKeyDown(event: KeyboardEvent) {
			if (event.key === "Escape") {
				setOpen(false);
			}
		}
		document.addEventListener("mousedown", handleClickOutside);
		window.addEventListener("keydown", handleKeyDown);
		return () => {
			document.removeEventListener("mousedown", handleClickOutside);
			window.removeEventListener("keydown", handleKeyDown);
		};
	}, [open]);

	if (!isAuthenticated || !user) {
		return null;
	}

	const roleLabel = getRoleLabel(role ?? "user", user.department);
	const initials = getUserInitials(user.name);

	async function handleLogout() {
		if (isSigningOut) return;
		setIsSigningOut(true);
		try {
			await logout();
		} finally {
			setIsSigningOut(false);
			setOpen(false);
		}
	}

	return (
		<div ref={containerRef} className="relative">
			<button
				type="button"
				onClick={() => setOpen((prev) => !prev)}
				aria-haspopup="menu"
				aria-expanded={open}
				aria-label={`${user.name} (${roleLabel}) account menu`}
				className={`inline-flex cursor-pointer items-center gap-2.5 rounded-xl border border-(--page-border) bg-(--page-surface) p-1 text-left transition-colors hover:border-(--page-border-strong) hover:bg-(--page-chip)/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--page-accent) ${
					compact ? "sm:pr-2.5" : "sm:pr-3"
				}`}
			>
				<span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-(--page-accent) text-xs font-semibold text-(--page-accent-foreground)">
					{initials}
				</span>

				<div className="hidden min-w-0 sm:block">
					<p className="max-w-36 truncate text-[13.5px] leading-4 font-semibold text-(--page-foreground)">
						{user.name}
					</p>
					<p className="mt-0.5 text-[11px] leading-3 font-medium text-(--page-accent-text)">
						{roleLabel}
					</p>
				</div>

				<ChevronDown
					aria-hidden="true"
					className={`hidden size-3.5 text-(--page-faint) transition-transform duration-150 sm:block ${
						open ? "rotate-180" : ""
					}`}
				/>
			</button>

			{open && (
				<div
					role="menu"
					aria-label="Account options"
					className="absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-2xl border border-(--page-border) bg-(--page-surface) shadow-lg shadow-black/10 dark:shadow-black/40"
				>
					<div className="flex items-center gap-3 border-b border-(--page-border) px-4 py-3.5">
						<span className="flex size-9.5 shrink-0 items-center justify-center rounded-xl bg-(--page-accent) text-xs font-semibold text-(--page-accent-foreground)">
							{initials}
						</span>
						<div className="min-w-0 flex-1">
							<p className="truncate text-sm font-semibold text-(--page-foreground)">
								{user.name}
							</p>
							<p className="truncate text-xs text-(--page-faint)">
								{user.email}
							</p>
							<span className="mt-1 inline-flex rounded-full border border-(--page-accent)/25 bg-(--page-chip) px-2 py-0.5 text-[10px] font-semibold text-(--page-accent-text)">
								{roleLabel}
							</span>
						</div>
					</div>

					<div className="p-1.5">
						<Link
							href="/dashboard"
							role="menuitem"
							onClick={() => setOpen(false)}
							className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-(--page-muted) transition-colors hover:bg-(--page-chip) hover:text-(--page-foreground)"
						>
							<LayoutDashboard aria-hidden="true" className="size-4" />
							Dashboard
						</Link>
						<Link
							href="/profile"
							role="menuitem"
							onClick={() => setOpen(false)}
							className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-(--page-muted) transition-colors hover:bg-(--page-chip) hover:text-(--page-foreground)"
						>
							<Settings aria-hidden="true" className="size-4" />
							Profile &amp; Settings
						</Link>
					</div>

					<div className="border-t border-(--page-border) p-1.5">
						<button
							type="button"
							role="menuitem"
							disabled={isSigningOut}
							onClick={() => void handleLogout()}
							className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-(--page-danger-text) transition-colors hover:bg-(--page-danger-bg) disabled:opacity-55"
						>
							{isSigningOut ? (
								<>
									<Loader2 aria-hidden="true" className="size-4 animate-spin" />
									Signing out…
								</>
							) : (
								<>
									<LogOut aria-hidden="true" className="size-4" />
									Log out
								</>
							)}
						</button>
					</div>
				</div>
			)}
		</div>
	);
}
