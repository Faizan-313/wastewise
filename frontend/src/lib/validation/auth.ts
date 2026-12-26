const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SPECIAL_CHAR_REGEX = /[!@#$%^&*(),.?":{}|<>]/;

export interface PasswordRule {
	id: string;
	label: string;
	met: boolean;
}

export function validateName(name: string): string | null {
	const trimmed = name.trim();
	if (!trimmed) {
		return "Full name is required.";
	}
	if (trimmed.length < 2) {
		return "Name must be at least 2 characters long.";
	}
	if (trimmed.length > 80) {
		return "Name must be 80 characters or fewer.";
	}
	return null;
}

export function validateEmail(email: string): string | null {
	const trimmed = email.trim();
	if (!trimmed) {
		return "Email address is required.";
	}
	if (!EMAIL_REGEX.test(trimmed)) {
		return "Please enter a valid email address.";
	}
	return null;
}

export function getPasswordRules(password: string): PasswordRule[] {
	return [
		{
			id: "length",
			label: "8 to 64 characters",
			met: password.length >= 8 && password.length <= 64,
		},
		{
			id: "upper",
			label: "At least one uppercase letter",
			met: /[A-Z]/.test(password),
		},
		{
			id: "lower",
			label: "At least one lowercase letter",
			met: /[a-z]/.test(password),
		},
		{
			id: "digit",
			label: "At least one number",
			met: /[0-9]/.test(password),
		},
		{
			id: "special",
			label: "At least one special character (!@#$%^&*...)",
			met: SPECIAL_CHAR_REGEX.test(password),
		},
	];
}

export function validatePasswordStrength(password: string): string | null {
	if (!password) {
		return "Password is required.";
	}
	const unmetRule = getPasswordRules(password).find((rule) => !rule.met);
	if (unmetRule) {
		return "Password must be 8–64 characters and include uppercase, lowercase, a number, and a special character.";
	}
	return null;
}

export function validateSignInPassword(password: string): string | null {
	if (!password || password.trim() === "") {
		return "Password is required.";
	}
	return null;
}
