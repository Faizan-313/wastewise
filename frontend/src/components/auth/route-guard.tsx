"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/auth-context";
import { useAppToast } from "@/components/toast-provider";

function RouteLoadingSkeleton() {
	return (
		<div className="w-full space-y-6 px-4 py-8 sm:px-6 lg:px-10 xl:px-12">
			<div className="h-9 w-56 animate-pulse rounded-xl bg-(--page-chip)" />
			<div className="h-24 w-full animate-pulse rounded-2xl border border-(--page-border) bg-(--page-surface)" />
			<div className="grid gap-5 md:grid-cols-3">
				<div className="h-44 animate-pulse rounded-2xl border border-(--page-border) bg-(--page-surface)" />
				<div className="h-44 animate-pulse rounded-2xl border border-(--page-border) bg-(--page-surface)" />
				<div className="h-44 animate-pulse rounded-2xl border border-(--page-border) bg-(--page-surface)" />
			</div>
		</div>
	);
}

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
	const router = useRouter();
	const toast = useAppToast();
	const { status } = useAuth();

	useEffect(() => {
		if (status === "unauthenticated") {
			toast.info(
				"Sign in required",
				"Please sign in to access this page.",
				"auth-guard-redirect",
			);
			router.replace("/auth/signin");
		}
	}, [status, router, toast]);

	if (status === "loading" || status === "unauthenticated") {
		return <RouteLoadingSkeleton />;
	}

	return <>{children}</>;
}

export function GuestOnlyRoute({ children }: { children: React.ReactNode }) {
	const router = useRouter();
	const { status } = useAuth();

	useEffect(() => {
		if (status === "authenticated") {
			router.replace("/handle-item");
		}
	}, [status, router]);

	if (status === "authenticated") {
		return <RouteLoadingSkeleton />;
	}

	return <>{children}</>;
}
