import Link from "next/link";
import { Leaf } from "lucide-react";

export function Footer() {
	return (
		<footer className="w-full border-t border-(--page-border) bg-(--page-bg)">
			<div className="ww-container flex flex-col items-start justify-between gap-4 py-6 text-sm text-(--page-soft) sm:flex-row sm:items-center">
				<div className="flex items-center gap-2.5">
					<span className="flex size-7 items-center justify-center rounded-lg bg-(--page-accent) text-(--page-accent-foreground)">
						<Leaf aria-hidden="true" className="size-3.5" />
					</span>
					<span className="font-semibold text-(--page-foreground)">WasteWise</span>
					<span className="text-(--page-faint)">· © 2026</span>
				</div>

				<div className="flex flex-wrap items-center gap-5">
					<Link href="/handle-item" className="transition-colors hover:text-(--page-accent-text)">
						AI Chat
					</Link>
					<Link href="/auth/signin" className="transition-colors hover:text-(--page-accent-text)">
						Sign in
					</Link>
					<Link href="/auth/signup" className="transition-colors hover:text-(--page-accent-text)">
						Sign up
					</Link>
				</div>
			</div>
		</footer>
	);
}
