"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Check } from "lucide-react";
import {
	AuthPasswordField,
	AuthTextField,
} from "@/components/auth/auth-fields";
import { useAppToast } from "@/components/toast-provider";
import { Button } from "@/components/ui/button";
import { getAuthErrorMessage, registerUser } from "@/lib/api/auth";
import {
	getPasswordRules,
	validateEmail,
	validateName,
	validatePasswordStrength,
} from "@/lib/validation/auth";

interface SignUpErrors {
	name?: string | null;
	email?: string | null;
	password?: string | null;
	form?: string | null;
}

export function SignUpForm() {
	const router = useRouter();
	const toast = useAppToast();

	const [name, setName] = useState("");
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [touched, setTouched] = useState<{
		name?: boolean;
		email?: boolean;
		password?: boolean;
	}>({});
	const [errors, setErrors] = useState<SignUpErrors>({});
	const [isSubmitting, setIsSubmitting] = useState(false);

	const passwordRules = getPasswordRules(password);

	function validateField(
		field: "name" | "email" | "password",
		value: string,
	) {
		if (field === "name") return validateName(value);
		if (field === "email") return validateEmail(value);
		return validatePasswordStrength(value);
	}

	function handleBlur(field: "name" | "email" | "password") {
		setTouched((prev) => ({ ...prev, [field]: true }));
		const value =
			field === "name" ? name : field === "email" ? email : password;
		setErrors((prev) => ({
			...prev,
			[field]: validateField(field, value),
		}));
	}

	function handleChange(
		field: "name" | "email" | "password",
		value: string,
	) {
		if (field === "name") {
			setName(value);
		} else if (field === "email") {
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

		const nameError = validateName(name);
		const emailError = validateEmail(email);
		const passwordError = validatePasswordStrength(password);

		setTouched({ name: true, email: true, password: true });
		setErrors({
			name: nameError,
			email: emailError,
			password: passwordError,
			form: null,
		});

		if (nameError || emailError || passwordError) {
			return;
		}

		setIsSubmitting(true);
		try {
			await registerUser({ name, email, password });
			toast.success(
				"Account created",
				"Please sign in to continue.",
				"auth-signup-status",
			);
			router.push("/auth/signin");
		} catch (error) {
			const message = getAuthErrorMessage(error, "register");
			setErrors((prev) => ({ ...prev, form: message }));
			toast.error("Registration failed", message, "auth-signup-status");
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
					id="signup-name"
					name="name"
					type="text"
					label="Full name"
					value={name}
					onChange={(value) => handleChange("name", value)}
					onBlur={() => handleBlur("name")}
					placeholder="Alex Morgan"
					autoComplete="name"
					autoFocus
					disabled={isSubmitting}
					error={errors.name}
				/>

				<AuthTextField
					id="signup-email"
					name="email"
					type="email"
					label="Email address"
					value={email}
					onChange={(value) => handleChange("email", value)}
					onBlur={() => handleBlur("email")}
					placeholder="you@example.com"
					autoComplete="email"
					disabled={isSubmitting}
					error={errors.email}
				/>

				<AuthPasswordField
					id="signup-password"
					name="password"
					label="Password"
					value={password}
					onChange={(value) => handleChange("password", value)}
					onBlur={() => handleBlur("password")}
					placeholder="Create a strong password"
					autoComplete="new-password"
					disabled={isSubmitting}
					error={errors.password}
				>
					<ul
						aria-label="Password requirements"
						className="mt-2.5 grid gap-2 rounded-xl border border-(--page-border) bg-(--page-surface-subtle) p-3.5 text-[13.5px] sm:grid-cols-2"
					>
						{passwordRules.map((rule) => (
							<li
								key={rule.id}
								className={`flex items-center gap-1.5 transition-colors ${
									rule.met
										? "font-medium text-(--page-accent-text)"
										: "text-(--page-soft)"
								}`}
							>
								<span
									aria-hidden="true"
									className={`flex size-3.5 shrink-0 items-center justify-center rounded-full border ${
										rule.met
											? "border-(--page-accent) bg-(--page-accent) text-(--page-accent-foreground)"
											: "border-(--page-border) bg-transparent"
									}`}
								>
									{rule.met && <Check className="size-2.5" strokeWidth={3} />}
								</span>
								<span>{rule.label}</span>
							</li>
						))}
					</ul>
				</AuthPasswordField>

				<Button
					type="submit"
					variant="accent"
					size="lg"
					loading={isSubmitting}
					loadingText="Creating account..."
					className="mt-2 h-12 w-full rounded-xl text-base font-semibold"
				>
					Create account
					<ArrowRight aria-hidden="true" className="size-4.5" />
				</Button>
			</form>

			<div className="mt-6 border-t border-(--page-border) pt-5 text-center text-[15px] text-(--page-soft)">
				Already have an account?{" "}
				<Link
					href="/auth/signin"
					className="font-semibold text-(--page-accent-text) hover:underline focus-visible:underline focus-visible:outline-none"
				>
					Sign in
				</Link>
			</div>
		</div>
	);
}
