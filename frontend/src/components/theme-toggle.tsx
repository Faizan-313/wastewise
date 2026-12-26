"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import {
	getServerThemeSnapshot,
	getThemeSnapshot,
	notifyThemeChange,
	subscribeToTheme,
	themeStorageKey,
} from "@/lib/theme";

interface ThemeToggleProps {
	variant?: "icon" | "pill";
	className?: string;
}

export function ThemeToggle({
	variant = "icon",
	className = "",
}: ThemeToggleProps) {
	const isDark = useSyncExternalStore(
		subscribeToTheme,
		getThemeSnapshot,
		getServerThemeSnapshot,
	);

	function toggleTheme() {
		const root = document.documentElement;
		const nextIsDark = !root.classList.contains("dark");

		root.classList.add("theme-transition");
		root.classList.toggle("dark", nextIsDark);
		root.style.colorScheme = nextIsDark ? "dark" : "light";
		try {
			window.localStorage.setItem(
				themeStorageKey,
				nextIsDark ? "dark" : "light",
			);
		} catch {
			// Ignore storage errors
		}
		notifyThemeChange();

		window.setTimeout(() => {
			root.classList.remove("theme-transition");
		}, 320);
	}

	if (variant === "pill") {
		return (
			<button
				type="button"
				aria-label={`Switch to ${isDark ? "light" : "dark"} mode`}
				aria-pressed={isDark}
				title={`Switch to ${isDark ? "light" : "dark"} mode`}
				onClick={toggleTheme}
				className={`inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-(--page-border) bg-(--page-surface) px-3 text-xs font-medium text-(--page-muted) transition-colors hover:bg-(--page-chip) hover:text-(--page-foreground) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--page-accent) ${className}`}
			>
				{isDark ? (
					<>
						<Sun aria-hidden="true" className="size-3.5 text-(--page-accent-text)" />
						<span>Light mode</span>
					</>
				) : (
					<>
						<Moon aria-hidden="true" className="size-3.5 text-(--page-accent-text)" />
						<span>Dark mode</span>
					</>
				)}
			</button>
		);
	}

	return (
		<button
			type="button"
			aria-label={`Switch to ${isDark ? "light" : "dark"} mode`}
			aria-pressed={isDark}
			title={`Switch to ${isDark ? "light" : "dark"} mode`}
			onClick={toggleTheme}
			className={`relative inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-(--page-border) bg-(--page-surface) text-(--page-muted) transition-colors hover:bg-(--page-chip) hover:text-(--page-foreground) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--page-accent) ${className}`}
		>
			<Sun
				aria-hidden="true"
				className={`absolute size-4 transition-all duration-200 ${
					isDark
						? "rotate-90 scale-0 opacity-0"
						: "rotate-0 scale-100 opacity-100"
				}`}
			/>
			<Moon
				aria-hidden="true"
				className={`absolute size-4 transition-all duration-200 ${
					isDark
						? "rotate-0 scale-100 opacity-100"
						: "-rotate-90 scale-0 opacity-0"
				}`}
			/>
		</button>
	);
}
