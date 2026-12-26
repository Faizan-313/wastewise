"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Leaf, Menu, X } from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonVariants } from "@/components/ui/button";

interface SiteHeaderProps {
	currentPage?: "home" | "signin" | "signup";
}

export function SiteHeader({ currentPage = "home" }: SiteHeaderProps) {
	const { isAuthenticated } = useAuth();
	const [mobileOpen, setMobileOpen] = useState(false);

	return (
		<header className="sticky top-0 z-40 w-full border-b border-(--page-border) bg-(--page-nav-bg) backdrop-blur-md">
			<nav
				aria-label="Main navigation"
				className="ww-container flex h-18 items-center justify-between gap-6"
			>
				{/* Left: Brand */}
				<Link
					href="/"
					className="flex shrink-0 items-center gap-2.5 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-(--page-accent)"
					aria-label="WasteWise home"
				>
					<span className="flex size-9.5 items-center justify-center rounded-xl bg-(--page-accent) text-(--page-accent-foreground)">
						<Leaf aria-hidden="true" className="size-5" strokeWidth={2} />
					</span>
					<span className="text-xl font-semibold tracking-tight text-(--page-foreground)">
						WasteWise
					</span>
				</Link>

				{/* Right: Actions */}
				<div className="flex shrink-0 items-center gap-2.5">
					<Link
						href="/handle-item"
						className="hidden rounded-lg px-3.5 py-2 text-[15px] font-medium text-(--page-muted) transition-colors hover:bg-(--page-chip) hover:text-(--page-foreground) sm:inline-flex"
					>
						AI Chat
					</Link>

					<ThemeToggle className="size-10 rounded-xl" />

					<div className="hidden items-center gap-2.5 sm:flex">
						{isAuthenticated ? (
							<Link
								href="/handle-item"
								className={buttonVariants({
									variant: "accent",
									size: "default",
									className: "h-10.5 rounded-xl px-5",
								})}
							>
								Open Chat
								<ArrowRight aria-hidden="true" className="size-4" />
							</Link>
						) : (
							<>
								{currentPage !== "signin" && (
									<Link
										href="/auth/signin"
										className={buttonVariants({
											variant: "ghost",
											size: "default",
											className: "h-10.5 rounded-xl px-4",
										})}
									>
										Sign in
									</Link>
								)}
								{currentPage !== "signup" && (
									<Link
										href="/auth/signup"
										className={buttonVariants({
											variant: "accent",
											size: "default",
											className: "h-10.5 rounded-xl px-5",
										})}
									>
										Get Started
										<ArrowRight aria-hidden="true" className="size-4" />
									</Link>
								)}
							</>
						)}
					</div>

					<button
						type="button"
						onClick={() => setMobileOpen((prev) => !prev)}
						aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
						aria-expanded={mobileOpen}
						className="inline-flex size-10 cursor-pointer items-center justify-center rounded-xl border border-(--page-border) bg-(--page-surface) text-(--page-foreground) transition-colors hover:bg-(--page-chip) sm:hidden"
					>
						{mobileOpen ? (
							<X aria-hidden="true" className="size-5" />
						) : (
							<Menu aria-hidden="true" className="size-5" />
						)}
					</button>
				</div>
			</nav>

			{mobileOpen && (
				<div className="border-t border-(--page-border) bg-(--page-surface) px-5 py-4 sm:hidden">
					<div className="flex flex-col gap-2">
						<Link
							href="/handle-item"
							onClick={() => setMobileOpen(false)}
							className={buttonVariants({
								variant: "accent",
								className: "h-11 w-full rounded-xl",
							})}
						>
							Start Chatting
							<ArrowRight aria-hidden="true" className="size-4" />
						</Link>
						{!isAuthenticated && (
							<div className="grid grid-cols-2 gap-2 pt-1">
								<Link
									href="/auth/signin"
									onClick={() => setMobileOpen(false)}
									className={buttonVariants({
										variant: "outline",
										className: "h-11 rounded-xl",
									})}
								>
									Sign in
								</Link>
								<Link
									href="/auth/signup"
									onClick={() => setMobileOpen(false)}
									className={buttonVariants({
										variant: "outline",
										className: "h-11 rounded-xl",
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
	);
}
