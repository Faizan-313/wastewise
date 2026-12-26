"use client";

import { useState } from "react";
import Link from "next/link";
import { LogOut, Mail, MessageSquare, ShieldCheck, User } from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button, buttonVariants } from "@/components/ui/button";

export function ProfileClient() {
	const { user, logout } = useAuth();
	const [confirmLogout, setConfirmLogout] = useState(false);
	const [isLoggingOut, setIsLoggingOut] = useState(false);

	async function handleLogout() {
		if (isLoggingOut) return;
		setIsLoggingOut(true);
		try {
			await logout();
		} finally {
			setIsLoggingOut(false);
		}
	}

	return (
		<div className="mx-auto w-full max-w-3xl space-y-6 px-5 py-10 sm:px-8">
			<div className="flex flex-wrap items-center justify-between gap-4">
				<div className="space-y-1">
					<h1 className="text-3xl font-semibold tracking-tight text-(--page-foreground)">
						Profile &amp; Settings
					</h1>
					<p className="text-[15.5px] text-(--page-soft)">
						Manage your account and theme preferences.
					</p>
				</div>
				<Link
					href="/handle-item"
					className={buttonVariants({
						variant: "outline",
						size: "default",
						className: "h-10 rounded-xl",
					})}
				>
					<MessageSquare aria-hidden="true" className="size-4" />
					Back to Chat
				</Link>
			</div>

			<section className="divide-y divide-(--page-border) overflow-hidden rounded-2xl border border-(--page-border) bg-(--page-surface)">
				<div className="flex items-center gap-3.5 px-5 py-4">
					<span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-(--page-chip) text-(--page-accent-text)">
						<User aria-hidden="true" className="size-4" />
					</span>
					<div className="min-w-0">
						<p className="text-xs text-(--page-soft)">Full name</p>
						<p className="truncate text-sm font-semibold text-(--page-foreground)">
							{user?.name ?? "—"}
						</p>
					</div>
				</div>

				<div className="flex items-center gap-3.5 px-5 py-4">
					<span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-(--page-chip) text-(--page-accent-text)">
						<Mail aria-hidden="true" className="size-4" />
					</span>
					<div className="min-w-0">
						<p className="text-xs text-(--page-soft)">Email address</p>
						<p className="truncate text-sm font-semibold text-(--page-foreground)">
							{user?.email ?? "—"}
						</p>
					</div>
				</div>

				<div className="flex items-center gap-3.5 px-5 py-4">
					<span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-(--page-chip) text-(--page-accent-text)">
						<ShieldCheck aria-hidden="true" className="size-4" />
					</span>
					<div>
						<p className="text-xs text-(--page-soft)">Security</p>
						<p className="text-sm text-(--page-foreground)">
							Authenticated via HTTP-only session cookies
						</p>
					</div>
				</div>

				<div className="flex items-center justify-between gap-4 px-5 py-4">
					<div>
						<p className="text-sm font-semibold text-(--page-foreground)">
							Appearance
						</p>
						<p className="text-xs text-(--page-soft)">
							Switch between light and dark theme
						</p>
					</div>
					<ThemeToggle variant="pill" />
				</div>
			</section>

			<section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-(--page-border) bg-(--page-surface) px-5 py-4">
				<div className="space-y-0.5">
					<p className="text-sm font-semibold text-(--page-foreground)">
						Sign out
					</p>
					<p className="text-xs text-(--page-soft)">
						End your session on this device.
					</p>
				</div>

				{confirmLogout ? (
					<div className="flex items-center gap-2">
						<Button
							type="button"
							variant="destructive"
							size="sm"
							loading={isLoggingOut}
							loadingText="Signing out..."
							onClick={handleLogout}
							className="h-10 rounded-xl px-4"
						>
							<LogOut aria-hidden="true" className="size-4" />
							Confirm
						</Button>
						<Button
							type="button"
							variant="outline"
							size="sm"
							disabled={isLoggingOut}
							onClick={() => setConfirmLogout(false)}
							className="h-9 rounded-xl"
						>
							Cancel
						</Button>
					</div>
				) : (
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={() => setConfirmLogout(true)}
						className="h-9 rounded-xl px-3.5"
					>
						<LogOut aria-hidden="true" className="size-4" />
						Log out
					</Button>
				)}
			</section>
		</div>
	);
}
