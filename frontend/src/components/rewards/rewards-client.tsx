"use client";

import Link from "next/link";
import { AlertCircle, Sparkles } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

export function RewardsClient() {
	return (
		<div className="w-full space-y-6 px-4 py-8 sm:px-6 lg:px-10 xl:px-12">
			<div className="space-y-1">
				<h1 className="text-2xl font-semibold tracking-tight text-(--page-foreground) sm:text-3xl">
					Rewards &amp; Activity
				</h1>
				<p className="text-sm text-(--page-soft)">
					Verified points and activity history.
				</p>
			</div>

			<div className="grid gap-5 md:grid-cols-2">
				<div className="rounded-2xl border border-(--page-border) bg-(--page-surface) p-6">
					<p className="text-sm font-medium text-(--page-soft)">
						Current Reward Points
					</p>
					<p className="mt-3 text-4xl font-semibold text-(--page-foreground)">
						—
					</p>
					<p className="mt-1 text-xs text-(--page-faint)">
						Points are only displayed when confirmed by the backend.
					</p>
				</div>

				<div className="rounded-2xl border border-(--page-border) bg-(--page-surface) p-6">
					<p className="text-sm font-medium text-(--page-soft)">
						Verified Activities
					</p>
					<p className="mt-3 text-4xl font-semibold text-(--page-foreground)">
						—
					</p>
					<p className="mt-1 text-xs text-(--page-faint)">
						No backend activity records available yet.
					</p>
				</div>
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
							Rewards API Pending
						</h2>
						<p className="text-sm text-(--page-soft)">
							Backend rewards and evidence-verification endpoints
							are not yet implemented.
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
					Open AI Chat
				</Link>
			</div>
		</div>
	);
}
