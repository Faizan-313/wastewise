"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
	Award,
	HeartHandshake,
	History,
	Leaf,
	LogOut,
	Menu,
	MessageSquare,
	User,
	X,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button, buttonVariants } from "@/components/ui/button";

const authenticatedNavItems = [
	{ href: "/handle-item", label: "Chat", icon: MessageSquare },
	{ href: "/history", label: "History", icon: History },
	{ href: "/donations", label: "Donations", icon: HeartHandshake },
	{ href: "/rewards", label: "Rewards", icon: Award },
	{ href: "/profile", label: "Profile", icon: User },
];

export function AppShell({ children }: { children: React.ReactNode }) {
	const pathname = usePathname();
	const { isAuthenticated, user, logout } = useAuth();
	const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
	const [isSigningOut, setIsSigningOut] = useState(false);

	async function handleSignOut() {
		if (isSigningOut) return;
		setIsSigningOut(true);
		try {
			await logout();
		} finally {
			setIsSigningOut(false);
			setMobileMenuOpen(false);
		}
	}

	return (
		<div className="flex min-h-screen flex-col overflow-x-clip bg-(--page-bg) text-(--page-foreground)">
			<header className="sticky top-0 z-40 border-b border-(--page-border) bg-(--page-bg)/95 backdrop-blur-sm">
				<nav
					aria-label="Application navigation"
					className="ww-container flex h-16 items-center justify-between gap-4"
				>
					<Link
						href={isAuthenticated ? "/handle-item" : "/"}
						className="flex items-center gap-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-(--page-accent)"
						aria-label="WasteWise"
					>
						<span className="flex size-8 items-center justify-center rounded-lg bg-(--page-accent) text-(--page-accent-foreground)">
							<Leaf aria-hidden="true" className="size-4" />
						</span>
						<span className="text-base font-semibold tracking-tight text-(--page-foreground)">
							WasteWise
						</span>
					</Link>

					<div className="hidden items-center gap-1 lg:flex">
						{isAuthenticated &&
							authenticatedNavItems.map(({ href, label, icon: Icon }) => {
								const isActive = pathname === href;
								return (
									<Link
										key={href}
										href={href}
										aria-current={isActive ? "page" : undefined}
										className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--page-accent) ${
											isActive
												? "bg-(--page-chip) text-(--page-accent-text)"
												: "text-(--page-muted) hover:bg-(--page-surface) hover:text-(--page-foreground)"
										}`}
									>
										<Icon aria-hidden="true" className="size-4" />
										{label}
									</Link>
								);
							})}
					</div>

					<div className="flex items-center gap-2">
						{isAuthenticated ? (
							<>
								<span className="hidden text-xs font-medium text-(--page-soft) xl:inline">
									{user?.name}
								</span>
								<Button
									type="button"
									variant="outline"
									size="sm"
									loading={isSigningOut}
									loadingText="Signing out..."
									onClick={handleSignOut}
									className="hidden h-9.5 rounded-xl px-4 text-sm lg:inline-flex"
								>
									<LogOut aria-hidden="true" className="size-4" />
									Log out
								</Button>
							</>
						) : (
							<div className="hidden items-center gap-2 sm:flex">
								<Link
									href="/auth/signin"
									className={buttonVariants({
										variant: "ghost",
										size: "sm",
										className: "h-8.5 rounded-lg px-3 text-xs",
									})}
								>
									Sign in
								</Link>
								<Link
									href="/auth/signup"
									className={buttonVariants({
										variant: "accent",
										size: "sm",
										className: "h-8.5 rounded-lg px-3.5 text-xs",
									})}
								>
									Sign up
								</Link>
							</div>
						)}

						<ThemeToggle className="size-8.5 rounded-lg" />

						<Button
							type="button"
							variant="outline"
							size="icon-sm"
							aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
							aria-expanded={mobileMenuOpen}
							onClick={() => setMobileMenuOpen((prev) => !prev)}
							className="size-8.5 rounded-lg lg:hidden"
						>
							{mobileMenuOpen ? (
								<X aria-hidden="true" className="size-4" />
							) : (
								<Menu aria-hidden="true" className="size-4" />
							)}
						</Button>
					</div>
				</nav>

				{mobileMenuOpen && (
					<div className="border-t border-(--page-border) bg-(--page-surface) px-4 py-3 lg:hidden">
						<div className="flex flex-col gap-1">
							{isAuthenticated ? (
								<>
									{authenticatedNavItems.map(({ href, label, icon: Icon }) => {
										const isActive = pathname === href;
										return (
											<Link
												key={href}
												href={href}
												onClick={() => setMobileMenuOpen(false)}
												className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
													isActive
														? "bg-(--page-chip) text-(--page-accent-text)"
														: "text-(--page-muted) hover:bg-(--page-surface-subtle) hover:text-(--page-foreground)"
												}`}
											>
												<Icon aria-hidden="true" className="size-4" />
												{label}
											</Link>
										);
									})}
									<Button
										type="button"
										variant="outline"
										loading={isSigningOut}
										loadingText="Signing out..."
										onClick={handleSignOut}
										className="mt-2 h-10 w-full justify-start rounded-xl px-3.5 text-[15px]"
									>
										<LogOut aria-hidden="true" className="size-4" />
										Log out
									</Button>
								</>
							) : (
								<div className="grid grid-cols-2 gap-2">
									<Link
										href="/auth/signin"
										onClick={() => setMobileMenuOpen(false)}
										className={buttonVariants({
											variant: "outline",
											className: "h-9 rounded-lg text-sm",
										})}
									>
										Sign in
									</Link>
									<Link
										href="/auth/signup"
										onClick={() => setMobileMenuOpen(false)}
										className={buttonVariants({
											variant: "accent",
											className: "h-9 rounded-lg text-sm",
										})}
									>
										Sign up
									</Link>
								</div>
							)}
						</div>
					</div>
				)}
			</header>

			<main className="flex-1">{children}</main>
		</div>
	);
}
