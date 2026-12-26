import { ApiError, apiRequest } from "@/lib/api/client";

export interface AuthUser {
	id: string;
	name: string;
	email: string;
}

export interface LoginPayload {
	email: string;
	password: string;
}

export interface RegisterPayload {
	name: string;
	email: string;
	password: string;
}

export interface LoginResponse {
	message: string;
	user?: AuthUser;
}

export interface RegisterResponse {
	message: string;
}

export interface AuthMessageResponse {
	message: string;
}

function isNonEmptyString(value: unknown): value is string {
	return typeof value === "string" && value.trim().length > 0;
}

function assertMessageResponse(
	data: unknown,
): asserts data is AuthMessageResponse {
	if (
		typeof data !== "object" ||
		data === null ||
		!("message" in data) ||
		!isNonEmptyString((data as { message: unknown }).message)
	) {
		throw new ApiError({
			status: 500,
			code: "INVALID_RESPONSE",
			message:
				"Received an unexpected response from the authentication service.",
		});
	}
}

export function getAuthErrorMessage(
	error: unknown,
	context: "login" | "register",
): string {
	if (!(error instanceof ApiError)) {
		return "Something went wrong. Please try again.";
	}

	if (error.isNetworkError) {
		return error.message;
	}

	if (error.code === "INVALID_RESPONSE") {
		return error.message;
	}

	if (error.status >= 500) {
		return "Our authentication service is temporarily unavailable. Please try again in a moment.";
	}

	if (context === "login") {
		if (error.status === 401 || error.code === "UNAUTHORIZED") {
			return "Invalid email or password. Please check your credentials and try again.";
		}
		if (error.status === 400 || error.code === "BAD_REQUEST") {
			if (error.message.toLowerCase().includes("email format")) {
				return "Please enter a valid email address.";
			}
			if (error.message.toLowerCase().includes("password must be")) {
				return "Invalid email or password. Please check your credentials and try again.";
			}
			return "Please enter both your email address and password.";
		}
	}

	if (context === "register") {
		if (error.status === 409 || error.code === "CONFLICT") {
			return "An account with this email already exists. Try signing in instead.";
		}
		if (error.status === 400 || error.code === "BAD_REQUEST") {
			if (error.message.toLowerCase().includes("email")) {
				return "Please enter a valid email address.";
			}
			if (error.message.toLowerCase().includes("password")) {
				return "Password must be 8–64 characters and include uppercase, lowercase, a number, and a special character.";
			}
			return "Please fill in your name, email address, and password.";
		}
	}

	return error.message || "Unable to complete authentication. Please try again.";
}

export async function loginUser(
	payload: LoginPayload,
): Promise<LoginResponse> {
	const data = await apiRequest<LoginResponse>("/api/auth/login", {
		method: "POST",
		body: {
			email: payload.email.trim(),
			password: payload.password,
		},
	});

	assertMessageResponse(data);
	return data;
}

export async function registerUser(
	payload: RegisterPayload,
): Promise<RegisterResponse> {
	const data = await apiRequest<RegisterResponse>("/api/auth/register", {
		method: "POST",
		body: {
			name: payload.name.trim(),
			email: payload.email.trim(),
			password: payload.password,
		},
	});

	assertMessageResponse(data);
	return data;
}

export async function logoutUser(): Promise<AuthMessageResponse> {
	const data = await apiRequest<AuthMessageResponse>("/api/auth/logout", {
		method: "POST",
	});
	assertMessageResponse(data);
	return data;
}

export async function refreshAuthSession(): Promise<AuthMessageResponse> {
	const data = await apiRequest<AuthMessageResponse>("/api/auth/refresh", {
		method: "POST",
	});
	assertMessageResponse(data);
	return data;
}
