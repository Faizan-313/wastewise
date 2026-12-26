"use client";

import { useState } from "react";
import { AlertCircle, Eye, EyeOff } from "lucide-react";

const inputBaseClassName =
	"h-12 w-full rounded-xl border border-(--page-border) bg-(--page-surface) px-4 text-base text-(--page-foreground) placeholder:text-(--page-faint) transition-colors outline-none focus-visible:border-(--page-accent) focus-visible:ring-3 focus-visible:ring-(--page-accent)/20 disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-destructive aria-[invalid=true]:focus-visible:ring-destructive/20";

interface AuthTextFieldProps {
	id: string;
	name: string;
	label: string;
	type?: "text" | "email";
	value: string;
	onChange: (value: string) => void;
	onBlur?: () => void;
	placeholder: string;
	autoComplete?: string;
	autoFocus?: boolean;
	disabled?: boolean;
	required?: boolean;
	error?: string | null;
}

export function AuthTextField({
	id,
	name,
	label,
	type = "text",
	value,
	onChange,
	onBlur,
	placeholder,
	autoComplete,
	autoFocus = false,
	disabled = false,
	required = true,
	error,
}: AuthTextFieldProps) {
	const errorId = `${id}-error`;

	return (
		<div className="space-y-2">
			<label
				htmlFor={id}
				className="block text-[15px] font-medium text-(--page-foreground)"
			>
				{label}
				{required && (
					<span aria-hidden="true" className="ml-1 text-destructive">
						*
					</span>
				)}
			</label>
			<input
				id={id}
				name={name}
				type={type}
				value={value}
				onChange={(event) => onChange(event.target.value)}
				onBlur={onBlur}
				placeholder={placeholder}
				autoComplete={autoComplete}
				autoFocus={autoFocus}
				disabled={disabled}
				required={required}
				aria-invalid={Boolean(error)}
				aria-describedby={error ? errorId : undefined}
				className={inputBaseClassName}
			/>
			{error && (
				<p
					id={errorId}
					role="alert"
					className="flex items-start gap-2 text-sm text-(--page-danger-text)"
				>
					<AlertCircle
						aria-hidden="true"
						className="mt-0.5 size-4 shrink-0"
					/>
					<span>{error}</span>
				</p>
			)}
		</div>
	);
}

interface AuthPasswordFieldProps {
	id: string;
	name: string;
	label: string;
	value: string;
	onChange: (value: string) => void;
	onBlur?: () => void;
	placeholder: string;
	autoComplete?: string;
	disabled?: boolean;
	required?: boolean;
	error?: string | null;
	children?: React.ReactNode;
}

export function AuthPasswordField({
	id,
	name,
	label,
	value,
	onChange,
	onBlur,
	placeholder,
	autoComplete,
	disabled = false,
	required = true,
	error,
	children,
}: AuthPasswordFieldProps) {
	const [showPassword, setShowPassword] = useState(false);
	const errorId = `${id}-error`;

	return (
		<div className="space-y-2">
			<label
				htmlFor={id}
				className="block text-[15px] font-medium text-(--page-foreground)"
			>
				{label}
				{required && (
					<span aria-hidden="true" className="ml-1 text-destructive">
						*
					</span>
				)}
			</label>
			<div className="relative">
				<input
					id={id}
					name={name}
					type={showPassword ? "text" : "password"}
					value={value}
					onChange={(event) => onChange(event.target.value)}
					onBlur={onBlur}
					placeholder={placeholder}
					autoComplete={autoComplete}
					disabled={disabled}
					required={required}
					aria-invalid={Boolean(error)}
					aria-describedby={error ? errorId : undefined}
					className={`${inputBaseClassName} pr-12`}
				/>
				<button
					type="button"
					onClick={() => setShowPassword((prev) => !prev)}
					disabled={disabled}
					aria-label={showPassword ? "Hide password" : "Show password"}
					aria-pressed={showPassword}
					className="absolute top-1/2 right-2 inline-flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-(--page-muted) transition-colors hover:bg-(--page-chip) hover:text-(--page-foreground) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--page-accent) disabled:pointer-events-none disabled:opacity-50"
				>
					{showPassword ? (
						<EyeOff aria-hidden="true" className="size-4.5" />
					) : (
						<Eye aria-hidden="true" className="size-4.5" />
					)}
				</button>
			</div>
			{error && (
				<p
					id={errorId}
					role="alert"
					className="flex items-start gap-2 text-sm text-(--page-danger-text)"
				>
					<AlertCircle
						aria-hidden="true"
						className="mt-0.5 size-4 shrink-0"
					/>
					<span>{error}</span>
				</p>
			)}
			{children}
		</div>
	);
}
