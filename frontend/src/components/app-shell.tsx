"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
	Award,
	HeartHandshake,
	History,
	LayoutDashboard,
	Leaf,
	Menu,
	MessageSquare,
	User,
	Users,
	X,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserMenu } from "@/components/user-menu";
import { Button, buttonVariants } from "@/components/ui/button";

interface NavItem {
	href: string;
	label: string;
	icon: typeof MessageSquare;
}

export function AppShell({ children }: { children: React.ReactNode }) {
	const pathname = usePathname();
	const { isAuthenticated, role, canCreateEmployees } = useAuth();
	const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

	const visibleNavItems: NavItem[] = (() => {
		if (!isAuthenticated) {
			return [{ href: "/handle-item", label: "Chat", icon: MessageSquare }];
		}

		if (role === "admin") {
			return [
				{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
				{ href: "/donations", label: "Donations", icon: HeartHandshake },
				{ href: "/team", label: "Team", icon: Users },
				{ href: "/profile", label: "Profile", icon: User },
			];
		}

		if (role === "employee") {
			return [
				{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
				{ href: "/donations", label: "Donations", icon: HeartHandshake },
				...(canCreateEmployees
					? [{ href: "/team", label: "HR Team", icon: Users }]
					: []),
				{ href: "/profile", label: "Profile", icon: User },
			];
		}

		return [
			{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
			{ href: "/handle-item", label: "Chat", icon: MessageSquare },
			{ href: "/history", label: "History", icon: History },
			{ href: "/donations", label: "Donations", icon: HeartHandshake },
			{ href: "/rewards", label: "Rewards", icon: Award },
			{ href: "/profile", label: "Profile", icon: User },
		];
	})();

	const brandHref = isAuthenticated
		? role === "user"
			? "/handle-item"
			: "/dashboard"
		: "/";

	return (
		<div className="flex min-h-screen flex-col overflow-x-clip bg-(--page-bg) text-(--page-foreground)">
			<header className="sticky top-0 z-40 border-b border-(--page-border) bg-(--page-nav-bg) backdrop-blur-md">
				<nav
					aria-label="Application navigation"
					className="ww-container flex h-16 items-center justify-between gap-4"
				>
					<Link
						href={brandHref}
						className="flex shrink-0 items-center gap-2.5 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-(--page-accent)"
						aria-label="WasteWise"
					>
						<span className="flex size-8.5 items-center justify-center rounded-xl bg-(--page-accent) text-(--page-accent-foreground)">
							<Leaf aria-hidden="true" className="size-4.5" />
						</span>
						<span className="text-[17px] font-semibold tracking-tight text-(--page-foreground)">
							WasteWise
						</span>
					</Link>

					<div className="hidden items-center gap-1 lg:flex">
						{visibleNavItems.map(({ href, label, icon: Icon }) => {
							const isActive = pathname === href;
							return (
								<Link
									key={href}
									href={href}
									aria-current={isActive ? "page" : undefined}
									className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--page-accent) ${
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

					<div className="flex shrink-0 items-center gap-2.5">
						<ThemeToggle className="size-9.5 rounded-xl" />

						{isAuthenticated ? (
							<UserMenu />
						) : (
							<div className="hidden items-center gap-2 sm:flex">
								<Link
									href="/auth/signin"
									className={buttonVariants({
										variant: "ghost",
										size: "sm",
										className: "h-9.5 rounded-xl px-3.5 text-sm",
									})}
								>
									Sign in
								</Link>
								<Link
									href="/auth/signup"
									className={buttonVariants({
										variant: "accent",
										size: "sm",
										className: "h-9.5 rounded-xl px-4 text-sm",
									})}
								>
									Sign up
								</Link>
							</div>
						)}

						<Button
							type="button"
							variant="outline"
							size="icon-sm"
							aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
							aria-expanded={mobileMenuOpen}
							onClick={() => setMobileMenuOpen((prev) => !prev)}
							className="size-9.5 rounded-xl lg:hidden"
						>
							{mobileMenuOpen ? (
								<X aria-hidden="true" className="size-4.5" />
							) : (
								<Menu aria-hidden="true" className="size-4.5" />
							)}
						</Button>
					</div>
				</nav>

				{mobileMenuOpen && (
					<div className="border-t border-(--page-border) bg-(--page-surface) px-4 py-3 lg:hidden">
						<div className="flex flex-col gap-1">
							{visibleNavItems.map(({ href, label, icon: Icon }) => {
								const isActive = pathname === href;
								return (
									<Link
										key={href}
										href={href}
										onClick={() => setMobileMenuOpen(false)}
										className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-[15px] font-medium transition-colors ${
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
							{!isAuthenticated && (
								<div className="mt-2 grid grid-cols-2 gap-2 border-t border-(--page-border) pt-3">
									<Link
										href="/auth/signin"
										onClick={() => setMobileMenuOpen(false)}
										className={buttonVariants({
											variant: "outline",
											className: "h-10 rounded-xl text-sm",
										})}
									>
										Sign in
									</Link>
									<Link
										href="/auth/signup"
										onClick={() => setMobileMenuOpen(false)}
										className={buttonVariants({
											variant: "accent",
											className: "h-10 rounded-xl text-sm",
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
