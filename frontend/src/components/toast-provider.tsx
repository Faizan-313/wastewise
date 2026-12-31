"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import { Toast } from "@base-ui/react/toast";
import {
	AlertCircle,
	AlertTriangle,
	CheckCircle2,
	Info,
	X,
} from "lucide-react";

export type ToastVariant = "success" | "error" | "warning" | "info";

interface ToastCustomData {
	variant?: ToastVariant;
}

interface ShowToastOptions {
	id?: string;
	title: string;
	description?: string;
	variant?: ToastVariant;
	timeout?: number;
}

const variantConfig: Record<
	ToastVariant,
	{
		icon: typeof CheckCircle2;
		iconClassName: string;
		badgeClassName: string;
		borderClassName: string;
	}
> = {
	success: {
		icon: CheckCircle2,
		iconClassName: "text-(--page-accent-text)",
		badgeClassName: "bg-(--page-chip)",
		borderClassName: "border-(--page-accent)/30",
	},
	error: {
		icon: AlertCircle,
		iconClassName: "text-(--page-danger-text)",
		badgeClassName: "bg-(--page-danger-bg)",
		borderClassName: "border-(--page-danger-border)",
	},
	warning: {
		icon: AlertTriangle,
		iconClassName: "text-(--page-warning-icon)",
		badgeClassName: "bg-(--page-warning-bg)",
		borderClassName: "border-(--page-warning-border)",
	},
	info: {
		icon: Info,
		iconClassName: "text-(--page-accent-text)",
		badgeClassName: "bg-(--page-chip)",
		borderClassName: "border-(--page-border)",
	},
};

function ToastList() {
	const { toasts } = Toast.useToastManager<ToastCustomData>();

	return (
		<Toast.Portal>
			<Toast.Viewport
				aria-label="Notifications"
				className="fixed top-4 right-4 left-4 z-[60] flex flex-col gap-2 outline-none sm:top-auto sm:right-5 sm:bottom-5 sm:left-auto sm:w-full sm:max-w-sm"
			>
				{toasts.map((toast) => {
					const variant: ToastVariant =
						toast.data?.variant ??
						(toast.type === "success" ||
						toast.type === "error" ||
						toast.type === "warning" ||
						toast.type === "info"
							? toast.type
							: "info");
					const style = variantConfig[variant];
					const Icon = style.icon;

					return (
						<Toast.Root
							key={toast.id}
							toast={toast}
							className={`group pointer-events-auto relative overflow-hidden rounded-xl border bg-(--page-surface) p-3.5 text-(--page-foreground) shadow-lg shadow-black/10 transition-all duration-200 data-ending-style:translate-y-2 data-ending-style:opacity-0 data-starting-style:translate-y-2 data-starting-style:opacity-0 dark:shadow-black/40 ${style.borderClassName}`}
						>
							<Toast.Content className="flex items-start gap-2.5">
								<span
									className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg ${style.badgeClassName} ${style.iconClassName}`}
								>
									<Icon aria-hidden="true" className="size-4" />
								</span>

								<div className="min-w-0 flex-1 space-y-0.5">
									{toast.title && (
										<Toast.Title className="text-sm font-semibold text-(--page-foreground)">
											{toast.title}
										</Toast.Title>
									)}
									{toast.description && (
										<Toast.Description className="text-xs leading-5 text-(--page-soft)">
											{toast.description}
										</Toast.Description>
									)}
								</div>

								<Toast.Close
									aria-label="Close notification"
									className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-(--page-faint) transition-colors hover:bg-(--page-surface-subtle) hover:text-(--page-foreground)"
								>
									<X aria-hidden="true" className="size-3.5" />
								</Toast.Close>
							</Toast.Content>
						</Toast.Root>
					);
				})}
			</Toast.Viewport>
		</Toast.Portal>
	);
}

export function AppToastProvider({
	children,
}: {
	children: React.ReactNode;
}) {
	return (
		<Toast.Provider limit={4} timeout={5000}>
			{children}
			<ToastList />
		</Toast.Provider>
	);
}

export function useAppToast() {
	const manager = Toast.useToastManager<ToastCustomData>();
	const managerRef = useRef(manager);

	useEffect(() => {
		managerRef.current = manager;
	}, [manager]);

	const show = useCallback(
		({
			id,
			title,
			description,
			variant = "info",
			timeout = 5000,
		}: ShowToastOptions) => {
			const dedupeId = id ?? `${variant}:${title}:${description ?? ""}`;

			return managerRef.current.add({
				id: dedupeId,
				title,
				description,
				type: variant,
				timeout,
				priority: variant === "error" ? "high" : "low",
				data: { variant },
			});
		},
		[],
	);

	return useMemo(
		() => ({
			show,
			success: (title: string, description?: string, id?: string) =>
				show({ id, title, description, variant: "success" }),
			error: (title: string, description?: string, id?: string) =>
				show({ id, title, description, variant: "error", timeout: 6000 }),
			warning: (title: string, description?: string, id?: string) =>
				show({ id, title, description, variant: "warning" }),
			info: (title: string, description?: string, id?: string) =>
				show({ id, title, description, variant: "info" }),
		}),
		[show],
	);
}
