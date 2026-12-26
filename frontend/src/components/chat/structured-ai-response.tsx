"use client";

import {
	AlertTriangle,
	CornerDownRight,
	HeartHandshake,
	Loader2,
	Recycle,
	ShieldCheck,
	Sprout,
	Tag,
	Wrench,
} from "lucide-react";
import type {
	NormalizedAnalysis,
	RecommendationAction,
} from "@/lib/api/conversation";

interface StructuredAiResponseProps {
	analysis: NormalizedAnalysis;
	isLatestAssistantMessage?: boolean;
	disabledFollowUps?: boolean;
	pendingSuggestion?: string | null;
	onSelectFollowUp?: (question: string) => void;
}

const actionMeta: Record<
	RecommendationAction,
	{ label: string; icon: typeof Recycle; className: string }
> = {
	reuse: {
		label: "Reuse",
		icon: Sprout,
		className:
			"border-(--page-accent)/25 bg-(--page-chip) text-(--page-accent-text)",
	},
	repair: {
		label: "Repair",
		icon: Wrench,
		className:
			"border-sky-500/25 bg-sky-500/10 text-sky-700 dark:border-sky-400/25 dark:text-sky-300",
	},
	recycle: {
		label: "Recycle",
		icon: Recycle,
		className:
			"border-emerald-600/25 bg-emerald-500/10 text-emerald-800 dark:border-emerald-400/25 dark:text-emerald-300",
	},
	donate: {
		label: "Donate",
		icon: HeartHandshake,
		className:
			"border-violet-500/25 bg-violet-500/10 text-violet-700 dark:border-violet-400/25 dark:text-violet-300",
	},
	"special-disposal": {
		label: "Special Disposal",
		icon: AlertTriangle,
		className:
			"border-(--page-warning-border) bg-(--page-warning-bg) text-(--page-warning-text)",
	},
};

function renderInlineText(text: string): React.ReactNode {
	const parts = text.split(/(\*\*[^*]+\*\*)/g);
	return parts.map((part, idx) => {
		if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
			return (
				<strong key={idx} className="font-semibold text-(--page-foreground)">
					{part.slice(2, -2)}
				</strong>
			);
		}
		return <span key={idx}>{part}</span>;
	});
}

function splitOptionTitle(option: string): { title: string | null; body: string } {
	const cleaned = option.replace(/^\s*(?:\d+\.|\*|-)\s*/, "").trim();
	const colonIndex = cleaned.indexOf(":");
	if (colonIndex > 0 && colonIndex <= 56) {
		const candidate = cleaned.slice(0, colonIndex).replace(/\*\*/g, "").trim();
		const rest = cleaned.slice(colonIndex + 1).trim();
		if (rest.length > 0 && candidate.split(/\s+/).length <= 7) {
			return { title: candidate, body: rest };
		}
	}
	return { title: null, body: cleaned };
}

export function StructuredAiResponse({
	analysis,
	isLatestAssistantMessage = false,
	disabledFollowUps = false,
	pendingSuggestion = null,
	onSelectFollowUp,
}: StructuredAiResponseProps) {
	const hasCategory = Boolean(analysis.wasteCategory);
	const hasOptions = analysis.disposalOptions.length > 0;
	const hasSafety = analysis.safetyPrecautions.length > 0;
	const hasFollowUps =
		analysis.followUpQuestions.length > 0 && Boolean(onSelectFollowUp);
	const hasExtra = analysis.extraFields.length > 0;

	return (
		<div className="space-y-5 text-base leading-7 text-(--page-foreground) sm:text-[17px] sm:leading-[1.7]">
			{(hasCategory || analysis.recommendedActions.length > 0) && (
				<div className="flex flex-wrap items-center gap-2">
					{hasCategory && (
						<span
							className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold sm:text-[13px] ${
								analysis.isHazardous
									? "border-(--page-warning-border) bg-(--page-warning-bg) text-(--page-warning-text)"
									: "border-(--page-accent)/30 bg-(--page-chip) text-(--page-accent-text)"
							}`}
						>
							<Tag aria-hidden="true" className="size-3.5 shrink-0" />
							{analysis.wasteCategory!.replace(/\*\*/g, "")}
						</span>
					)}

					{analysis.recommendedActions.map((action) => {
						const meta = actionMeta[action];
						const Icon = meta.icon;
						return (
							<span
								key={action}
								className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.className}`}
							>
								<Icon aria-hidden="true" className="size-3.5 shrink-0" />
								{meta.label}
							</span>
						);
					})}
				</div>
			)}

			{analysis.content && (
				<div className="space-y-2.5 whitespace-pre-wrap text-(--page-foreground)">
					{analysis.content.split(/\n{2,}/).map((paragraph, index) => (
						<p key={index}>{renderInlineText(paragraph)}</p>
					))}
				</div>
			)}

			{hasOptions && (
				<section
					aria-label="Disposal and reuse options"
					className="space-y-3 border-t border-(--page-border) pt-4"
				>
					<h3 className="flex items-center gap-2 text-xs font-semibold tracking-wider text-(--page-soft) uppercase sm:text-[13px]">
						<Recycle aria-hidden="true" className="size-4 text-(--page-accent-text)" />
						Disposal &amp; Reuse Options
					</h3>
					<ol className="space-y-2.5">
						{analysis.disposalOptions.map((option, index) => {
							const { title, body } = splitOptionTitle(option);
							return (
								<li
									key={`${index}-${option.slice(0, 24)}`}
									className="flex items-start gap-3"
								>
									<span className="mt-1 flex size-6 shrink-0 items-center justify-center rounded-full bg-(--page-chip) text-xs font-semibold text-(--page-accent-text)">
										{index + 1}
									</span>
									<div className="min-w-0 flex-1 text-[15.5px] leading-6.5 sm:text-[16.5px]">
										{title ? (
											<>
												<span className="font-semibold text-(--page-foreground)">
													{title}:{" "}
												</span>
												<span className="text-(--page-muted)">
													{renderInlineText(body)}
												</span>
											</>
										) : (
											<span className="text-(--page-muted)">
												{renderInlineText(body)}
											</span>
										)}
									</div>
								</li>
							);
						})}
					</ol>
				</section>
			)}

			{hasSafety && (
				<aside
					role={analysis.isHazardous ? "alert" : "note"}
					aria-label="Safety precautions"
					className={`rounded-2xl border px-4 py-3.5 ${
						analysis.isHazardous
							? "border-(--page-warning-border) bg-(--page-warning-bg) text-(--page-warning-text)"
							: "border-(--page-border) bg-(--page-surface-subtle) text-(--page-foreground)"
					}`}
				>
					<div className="mb-2 flex items-center gap-2 text-xs font-semibold tracking-wider uppercase sm:text-[13px]">
						{analysis.isHazardous ? (
							<AlertTriangle
								aria-hidden="true"
								className="size-4.5 shrink-0 text-(--page-warning-icon)"
							/>
						) : (
							<ShieldCheck
								aria-hidden="true"
								className="size-4.5 shrink-0 text-(--page-accent-text)"
							/>
						)}
						<span>
							{analysis.isHazardous ? "Safety Warning" : "Safety Precautions"}
						</span>
					</div>
					<ul className="space-y-1.5 text-[15px] leading-6">
						{analysis.safetyPrecautions.map((item, index) => (
							<li
								key={`${index}-${item.slice(0, 20)}`}
								className="flex items-start gap-2.5"
							>
								<span
									aria-hidden="true"
									className={`mt-2.5 size-1.5 shrink-0 rounded-full ${
										analysis.isHazardous
											? "bg-(--page-warning-icon)"
											: "bg-(--page-accent)"
									}`}
								/>
								<span>{renderInlineText(item.replace(/^\s*(?:\d+\.|\*|-)\s*/, ""))}</span>
							</li>
						))}
					</ul>
				</aside>
			)}

			{hasExtra && (
				<dl className="grid gap-2 border-t border-(--page-border) pt-3.5 text-[15px] sm:grid-cols-2">
					{analysis.extraFields.map((field) => (
						<div key={field.key} className="space-y-0.5">
							<dt className="text-xs font-semibold text-(--page-soft) uppercase">
								{field.label}
							</dt>
							<dd className="text-(--page-foreground)">{field.value}</dd>
						</div>
					))}
				</dl>
			)}

			{hasFollowUps && (
				<div className="space-y-2.5 pt-1">
					<p className="text-sm font-medium text-(--page-soft)">
						{isLatestAssistantMessage ? "Follow-up questions" : "Suggested follow-ups"}
					</p>
					<div className="flex flex-wrap gap-2">
						{analysis.followUpQuestions.map((question) => {
							const isThisPending = pendingSuggestion === question;
							return (
								<button
									key={question}
									type="button"
									disabled={disabledFollowUps}
									aria-busy={isThisPending || undefined}
									onClick={() => onSelectFollowUp?.(question)}
									className="group inline-flex cursor-pointer items-center gap-2 rounded-xl border border-(--page-border) bg-(--page-surface) px-3.5 py-2 text-left text-[14.5px] font-medium text-(--page-muted) transition-colors hover:border-(--page-accent)/50 hover:bg-(--page-chip) hover:text-(--page-foreground) active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--page-accent) disabled:cursor-not-allowed disabled:opacity-55"
								>
									{isThisPending ? (
										<Loader2
											aria-hidden="true"
											className="size-4 shrink-0 animate-spin text-(--page-accent-text)"
										/>
									) : (
										<CornerDownRight
											aria-hidden="true"
											className="size-4 shrink-0 text-(--page-accent-text) transition-transform group-hover:translate-x-0.5"
										/>
									)}
									<span>{question}</span>
								</button>
							);
						})}
					</div>
				</div>
			)}
		</div>
	);
}
