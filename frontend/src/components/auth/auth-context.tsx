"use client";

import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useState,
} from "react";
import { useRouter } from "next/navigation";
import { useAppToast } from "@/components/toast-provider";
import {
	canRegisterEmployees,
	isHrEmployee,
	logoutUser,
	normalizeRole,
	refreshAuthSession,
	type AuthUser,
	type UserRole,
} from "@/lib/api/auth";
import { ApiError } from "@/lib/api/client";

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

export interface SessionUser {
	id?: string;
	name: string;
	email: string;
	role: UserRole;
	department?: string;
	designation?: string;
}

interface AuthContextValue {
	user: SessionUser | null;
	role: UserRole | null;
	status: AuthStatus;
	isAuthenticated: boolean;
	isAdmin: boolean;
	isEmployee: boolean;
	isHr: boolean;
	canCreateEmployees: boolean;
	setAuthenticatedUser: (user: AuthUser | SessionUser) => void;
	logout: () => Promise<void>;
	clearLocalSession: () => void;
}

const SESSION_USER_KEY = "wastewise-session-user";

const AuthContext = createContext<AuthContextValue | null>(null);

function readStoredUser(): SessionUser | null {
	if (typeof window === "undefined") {
		return null;
	}
	try {
		const raw = window.sessionStorage.getItem(SESSION_USER_KEY);
		if (!raw) {
			return null;
		}
		const parsed = JSON.parse(raw) as unknown;
		if (
			typeof parsed === "object" &&
			parsed !== null &&
			"name" in parsed &&
			"email" in parsed &&
			typeof (parsed as { name: unknown }).name === "string" &&
			typeof (parsed as { email: unknown }).email === "string"
		) {
			const record = parsed as Record<string, unknown>;
			return {
				id: typeof record.id === "string" ? record.id : undefined,
				name: record.name as string,
				email: record.email as string,
				role: normalizeRole(record.role),
				department:
					typeof record.department === "string"
						? record.department.trim().toLowerCase()
						: undefined,
				designation:
					typeof record.designation === "string"
						? record.designation.trim()
						: undefined,
			};
		}
		return null;
	} catch {
		return null;
	}
}

function writeStoredUser(user: SessionUser | null) {
	if (typeof window === "undefined") {
		return;
	}
	try {
		if (user) {
			window.sessionStorage.setItem(
				SESSION_USER_KEY,
				JSON.stringify(user),
			);
		} else {
			window.sessionStorage.removeItem(SESSION_USER_KEY);
		}
	} catch {
		// Ignore storage quota errors
	}
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
	const router = useRouter();
	const toast = useAppToast();

	const [user, setUser] = useState<SessionUser | null>(null);
	const [status, setStatus] = useState<AuthStatus>("loading");

	useEffect(() => {
		let active = true;

		async function verifySession() {
			const cachedUser = readStoredUser();
			if (!cachedUser) {
				if (active) {
					setUser(null);
					setStatus("unauthenticated");
				}
				return;
			}

			try {
				await refreshAuthSession();
				if (active) {
					setUser(cachedUser);
					setStatus("authenticated");
				}
			} catch (error) {
				if (!active) {
					return;
				}
				if (error instanceof ApiError && error.isNetworkError) {
					setUser(cachedUser);
					setStatus("authenticated");
					return;
				}
				writeStoredUser(null);
				setUser(null);
				setStatus("unauthenticated");
			}
		}

		void verifySession();
		return () => {
			active = false;
		};
	}, []);

	const setAuthenticatedUser = useCallback(
		(nextUser: AuthUser | SessionUser) => {
			const sanitized: SessionUser = {
				id: nextUser.id,
				name: nextUser.name,
				email: nextUser.email,
				role: normalizeRole(nextUser.role),
				department:
					typeof nextUser.department === "string" && nextUser.department.trim()
						? nextUser.department.trim().toLowerCase()
						: undefined,
				designation:
					typeof nextUser.designation === "string" && nextUser.designation.trim()
						? nextUser.designation.trim()
						: undefined,
			};
			writeStoredUser(sanitized);
			setUser(sanitized);
			setStatus("authenticated");
		},
		[],
	);

	const clearLocalSession = useCallback(() => {
		writeStoredUser(null);
		setUser(null);
		setStatus("unauthenticated");
	}, []);

	const logout = useCallback(async () => {
		try {
			await logoutUser();
			toast.success(
				"Signed out",
				"You have been signed out of WasteWise.",
				"auth-logout",
			);
		} catch (error) {
			if (error instanceof ApiError && error.isNetworkError) {
				toast.warning(
					"Signed out locally",
					"Server could not be reached, but your local session was cleared.",
					"auth-logout",
				);
			} else {
				toast.info(
					"Signed out",
					"Your session has ended.",
					"auth-logout",
				);
			}
		} finally {
			clearLocalSession();
			router.push("/");
		}
	}, [clearLocalSession, router, toast]);

	const value = useMemo<AuthContextValue>(
		() => ({
			user,
			role: user?.role ?? null,
			status,
			isAuthenticated: status === "authenticated" && user !== null,
			isAdmin: status === "authenticated" && user?.role === "admin",
			isEmployee: status === "authenticated" && user?.role === "employee",
			isHr: status === "authenticated" && isHrEmployee(user),
			canCreateEmployees:
				status === "authenticated" && canRegisterEmployees(user),
			setAuthenticatedUser,
			logout,
			clearLocalSession,
		}),
		[user, status, setAuthenticatedUser, logout, clearLocalSession],
	);

	return (
		<AuthContext.Provider value={value}>{children}</AuthContext.Provider>
	);
}

export function useAuth() {
	const context = useContext(AuthContext);
	if (!context) {
		throw new Error("useAuth must be used within an AuthProvider");
	}
	return context;
}
