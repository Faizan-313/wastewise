"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { useAppToast } from "@/components/toast-provider";
import { buttonVariants } from "@/components/ui/button";
import type { UserRole } from "@/lib/api/auth";

function RouteLoadingSkeleton() {
	return (
		<div className="ww-container space-y-6 py-10">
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

function AccessDenied({
	title = "Access restricted",
	description = "Your account role does not have permission to view this page.",
	backHref = "/dashboard",
	backLabel = "Back to Dashboard",
}: {
	title?: string;
	description?: string;
	backHref?: string;
	backLabel?: string;
}) {
	return (
		<div className="mx-auto flex w-full max-w-xl flex-col items-center justify-center px-5 py-20 text-center">
			<span className="flex size-12 items-center justify-center rounded-2xl border border-(--page-warning-border) bg-(--page-warning-bg) text-(--page-warning-icon)">
				<ShieldAlert aria-hidden="true" className="size-6" />
			</span>
			<h1 className="mt-5 text-2xl font-semibold tracking-tight text-(--page-foreground)">
				{title}
			</h1>
			<p className="mt-2 text-[15.5px] leading-6 text-(--page-soft)">
				{description}
			</p>
			<Link
				href={backHref}
				className={buttonVariants({
					variant: "accent",
					className: "mt-6 h-10.5 rounded-xl px-5",
				})}
			>
				<ArrowLeft aria-hidden="true" className="size-4" />
				{backLabel}
			</Link>
		</div>
	);
}

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
	const router = useRouter();
	const toast = useAppToast();
	const { status } = useAuth();
	const redirectedRef = useRef(false);

	useEffect(() => {
		if (status === "unauthenticated" && !redirectedRef.current) {
			redirectedRef.current = true;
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

export function RoleGuard({
	allowedRoles,
	children,
}: {
	allowedRoles: UserRole[];
	children: React.ReactNode;
}) {
	const router = useRouter();
	const toast = useAppToast();
	const { status, role } = useAuth();
	const redirectedRef = useRef(false);

	useEffect(() => {
		if (status === "unauthenticated" && !redirectedRef.current) {
			redirectedRef.current = true;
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

	if (!role || !allowedRoles.includes(role)) {
		return (
			<AccessDenied
				backHref={role === "user" ? "/handle-item" : "/dashboard"}
				backLabel={role === "user" ? "Back to Chat" : "Back to Dashboard"}
			/>
		);
	}

	return <>{children}</>;
}

export function HrOrAdminGuard({ children }: { children: React.ReactNode }) {
	const router = useRouter();
	const toast = useAppToast();
	const { status, role, user, canCreateEmployees } = useAuth();
	const redirectedRef = useRef(false);

	useEffect(() => {
		if (status === "unauthenticated" && !redirectedRef.current) {
			redirectedRef.current = true;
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

	if (!canCreateEmployees) {
		const isMissingDepartment =
			role === "employee" && !user?.department;
		return (
			<AccessDenied
				title="HR or Admin access required"
				description={
					isMissingDepartment
						? "Employee registration is restricted to Admins and Human Resources employees. Your department is not included in the current backend login response, so access is hidden for safety."
						: "Only Admins and Human Resources employees can access team and employee registration."
				}
				backHref={role === "user" ? "/handle-item" : "/dashboard"}
				backLabel={role === "user" ? "Back to Chat" : "Back to Dashboard"}
			/>
		);
	}

	return <>{children}</>;
}

export function GuestOnlyRoute({ children }: { children: React.ReactNode }) {
	const router = useRouter();
	const { status, role } = useAuth();

	useEffect(() => {
		if (status === "authenticated") {
			router.replace(
				role === "admin" || role === "employee" ? "/dashboard" : "/handle-item",
			);
		}
	}, [status, role, router]);

	if (status === "authenticated") {
		return <RouteLoadingSkeleton />;
	}

	return <>{children}</>;
}
