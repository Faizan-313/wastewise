"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight } from "lucide-react";
import {
	AuthPasswordField,
	AuthTextField,
} from "@/components/auth/auth-fields";
import { useAuth } from "@/components/auth/auth-context";
import { useAppToast } from "@/components/toast-provider";
import { Button } from "@/components/ui/button";
import {
	getAuthErrorMessage,
	getRoleLabel,
	loginUser,
	normalizeRole,
} from "@/lib/api/auth";
import {
	validateEmail,
	validateSignInPassword,
} from "@/lib/validation/auth";

interface SignInErrors {
	email?: string | null;
	password?: string | null;
	form?: string | null;
}

export function SignInForm() {
	const router = useRouter();
	const toast = useAppToast();
	const { setAuthenticatedUser } = useAuth();

	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [touched, setTouched] = useState<{
		email?: boolean;
		password?: boolean;
	}>({});
	const [errors, setErrors] = useState<SignInErrors>({});
	const [isSubmitting, setIsSubmitting] = useState(false);

	function validateField(field: "email" | "password", value: string) {
		if (field === "email") {
			return validateEmail(value);
		}
		return validateSignInPassword(value);
	}

	function handleBlur(field: "email" | "password") {
		setTouched((prev) => ({ ...prev, [field]: true }));
		const value = field === "email" ? email : password;
		setErrors((prev) => ({
			...prev,
			[field]: validateField(field, value),
		}));
	}

	function handleChange(field: "email" | "password", value: string) {
		if (field === "email") {
			setEmail(value);
		} else {
			setPassword(value);
		}

		if (touched[field]) {
			setErrors((prev) => ({
				...prev,
				[field]: validateField(field, value),
				form: null,
			}));
		} else if (errors.form) {
			setErrors((prev) => ({ ...prev, form: null }));
		}
	}

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (isSubmitting) return;

		const emailError = validateEmail(email);
		const passwordError = validateSignInPassword(password);

		setTouched({ email: true, password: true });
		setErrors({
			email: emailError,
			password: passwordError,
			form: null,
		});

		if (emailError || passwordError) {
			return;
		}

		setIsSubmitting(true);
		try {
			const response = await loginUser({ email, password });
			const resolvedRole = normalizeRole(response.user?.role);
			if (response.user) {
				setAuthenticatedUser({
					...response.user,
					role: resolvedRole,
				});
			} else {
				setAuthenticatedUser({
					name: email.split("@")[0] || "WasteWise User",
					email: email.trim(),
					role: resolvedRole,
				});
			}
			toast.success(
				"Welcome back",
				`Signed in as ${getRoleLabel(resolvedRole, response.user?.department)}.`,
				"auth-signin-status",
			);
			router.push(
				resolvedRole === "admin" || resolvedRole === "employee"
					? "/dashboard"
					: "/handle-item",
			);
			router.refresh();
		} catch (error) {
			const message = getAuthErrorMessage(error, "login");
			setErrors((prev) => ({ ...prev, form: message }));
			toast.error("Sign in failed", message, "auth-signin-status");
		} finally {
			setIsSubmitting(false);
		}
	}

	return (
		<div>
			{errors.form && (
				<div
					role="alert"
					className="mb-5 flex items-start gap-2.5 rounded-xl border border-(--page-danger-border) bg-(--page-danger-bg) p-3 text-sm text-(--page-danger-text)"
				>
					<AlertCircle
						aria-hidden="true"
						className="mt-0.5 size-4 shrink-0"
					/>
					<span>{errors.form}</span>
				</div>
			)}

			<form onSubmit={handleSubmit} noValidate className="space-y-4">
				<AuthTextField
					id="signin-email"
					name="email"
					type="email"
					label="Email address"
					value={email}
					onChange={(value) => handleChange("email", value)}
					onBlur={() => handleBlur("email")}
					placeholder="you@example.com"
					autoComplete="email"
					autoFocus
					disabled={isSubmitting}
					error={errors.email}
				/>

				<AuthPasswordField
					id="signin-password"
					name="password"
					label="Password"
					value={password}
					onChange={(value) => handleChange("password", value)}
					onBlur={() => handleBlur("password")}
					placeholder="Enter your password"
					autoComplete="current-password"
					disabled={isSubmitting}
					error={errors.password}
				/>

				<Button
					type="submit"
					variant="accent"
					size="lg"
					loading={isSubmitting}
					loadingText="Signing in..."
					className="mt-2 h-12 w-full rounded-xl text-base font-semibold"
				>
					Sign in
					<ArrowRight aria-hidden="true" className="size-4.5" />
				</Button>
			</form>

			<div className="mt-6 border-t border-(--page-border) pt-5 text-center text-[15px] text-(--page-soft)">
				Don&apos;t have an account?{" "}
				<Link
					href="/auth/signup"
					className="font-semibold text-(--page-accent-text) hover:underline focus-visible:underline focus-visible:outline-none"
				>
					Create an account
				</Link>
			</div>
		</div>
	);
}
