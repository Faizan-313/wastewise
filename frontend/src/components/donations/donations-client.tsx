"use client";

import Link from "next/link";
import { AlertCircle, Sparkles } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

export function DonationsClient() {
	return (
		<div className="w-full space-y-6 px-4 py-8 sm:px-6 lg:px-10 xl:px-12">
			<div className="space-y-1">
				<h1 className="text-2xl font-semibold tracking-tight text-(--page-foreground) sm:text-3xl">
					Donations
				</h1>
				<p className="text-sm text-(--page-soft)">
					Pass along usable items locally.
				</p>
			</div>

			<div
				role="status"
				className="flex flex-col items-start gap-4 rounded-2xl border border-(--page-border) bg-(--page-surface) p-6"
			>
				<div className="flex items-start gap-3">
					<span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-(--page-warning-bg) text-(--page-warning-icon)">
						<AlertCircle aria-hidden="true" className="size-4" />
					</span>
					<div className="space-y-1">
						<h2 className="text-sm font-semibold text-(--page-foreground)">
							Donations API Pending
						</h2>
						<p className="text-sm text-(--page-soft)">
							Backend{" "}
							<code className="rounded bg-(--page-surface-subtle) px-1.5 py-0.5 font-mono text-xs">
								/api/donations
							</code>{" "}
							endpoints are not yet implemented.
						</p>
					</div>
				</div>

				<Link
					href="/handle-item"
					className={buttonVariants({
						variant: "accent",
						size: "sm",
						className: "h-9 rounded-xl px-4",
					})}
				>
					<Sparkles aria-hidden="true" className="size-4" />
					Open AI Chat instead
				</Link>
			</div>
		</div>
	);
}
