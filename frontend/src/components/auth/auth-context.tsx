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
	logoutUser,
	refreshAuthSession,
	type AuthUser,
} from "@/lib/api/auth";
import { ApiError } from "@/lib/api/client";

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

export interface SessionUser {
	name: string;
	email: string;
}

interface AuthContextValue {
	user: SessionUser | null;
	status: AuthStatus;
	isAuthenticated: boolean;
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
			return {
				name: (parsed as { name: string }).name,
				email: (parsed as { email: string }).email,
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
				name: nextUser.name,
				email: nextUser.email,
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
			status,
			isAuthenticated: status === "authenticated" && user !== null,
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
