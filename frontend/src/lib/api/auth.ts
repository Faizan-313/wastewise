import { ApiError, apiRequest } from "@/lib/api/client";

export type UserRole = "user" | "employee" | "admin";

export const EMPLOYEE_DEPARTMENTS = [
	"waste management",
	"donation",
	"logistics",
	"customer support",
	"operations",
	"finance",
	"human resources",
	"it",
	"legal",
] as const;

export type EmployeeDepartment = (typeof EMPLOYEE_DEPARTMENTS)[number];

export interface EmployeeLocation {
	country: string;
	state: string;
	city: string;
}

export interface AuthUser {
	id: string;
	name: string;
	email: string;
	role: UserRole;
	department?: EmployeeDepartment | string;
	designation?: string;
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

export interface RegisterEmployeePayload {
	name: string;
	email: string;
	password: string;
	department: EmployeeDepartment;
	designation: string;
	location: EmployeeLocation[];
}

export interface RegisterAdminPayload {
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

export function normalizeRole(value: unknown): UserRole {
	if (value === "admin" || value === "employee" || value === "user") {
		return value;
	}
	return "user";
}

export function getRoleLabel(
	role: UserRole,
	department?: string | null,
): string {
	switch (role) {
		case "admin":
			return "Admin";
		case "employee":
			return department?.trim().toLowerCase() === "human resources"
				? "HR"
				: "Employee";
		default:
			return "User";
	}
}

export function isHrEmployee(user?: {
	role?: UserRole | null;
	department?: string | null;
} | null): boolean {
	if (!user) return false;
	return (
		user.role === "employee" &&
		typeof user.department === "string" &&
		user.department.trim().toLowerCase() === "human resources"
	);
}

export function canRegisterEmployees(user?: {
	role?: UserRole | null;
	department?: string | null;
} | null): boolean {
	if (!user) return false;
	return user.role === "admin" || isHrEmployee(user);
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

export type AuthErrorContext =
	| "login"
	| "register"
	| "register-employee"
	| "register-admin";

export function getAuthErrorMessage(
	error: unknown,
	context: AuthErrorContext,
): string {
	if (!(error instanceof ApiError)) {
		return "Something went wrong. Please try again.";
	}

	if (error.isNetworkError || error.code === "INVALID_RESPONSE") {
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
			return "Please enter both your email address and password.";
		}
	}

	if (
		context === "register" ||
		context === "register-employee" ||
		context === "register-admin"
	) {
		if (error.status === 401 || error.code === "UNAUTHORIZED") {
			return "Your session has expired. Please sign in again.";
		}
		if (error.status === 403 || error.code === "FORBIDDEN") {
			if (context === "register-employee") {
				return "Only admins or active Human Resources employees can register employees.";
			}
			if (context === "register-admin") {
				return "Only admins can register new admin accounts.";
			}
			return "You are not authorized to perform this action.";
		}
		if (error.status === 409 || error.code === "CONFLICT") {
			return "An account with this email already exists.";
		}
		if (error.status === 400 || error.code === "BAD_REQUEST") {
			const lower = error.message.toLowerCase();
			if (lower.includes("department")) {
				return "Please select a valid employee department.";
			}
			if (lower.includes("location")) {
				return "Please provide at least one valid assigned location (country, state, and city).";
			}
			if (lower.includes("email")) {
				return "Please enter a valid email address.";
			}
			if (lower.includes("password")) {
				return "Password must be 8–64 characters and include uppercase, lowercase, a number, and a special character.";
			}
			return error.message || "Please complete all required fields.";
		}
	}

	return error.message || "Unable to complete authentication. Please try again.";
}

async function authenticatedAuthPost<T>(
	endpoint: string,
	body: unknown,
): Promise<T> {
	try {
		return await apiRequest<T>(endpoint, { method: "POST", body });
	} catch (error) {
		if (
			error instanceof ApiError &&
			error.status === 401 &&
			error.code === "UNAUTHORIZED"
		) {
			try {
				await refreshAuthSession();
				return await apiRequest<T>(endpoint, { method: "POST", body });
			} catch {
				throw new ApiError({
					status: 401,
					code: "SESSION_EXPIRED",
					message: "Your session has expired. Please sign in again.",
				});
			}
		}
		throw error;
	}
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

export async function registerEmployee(
	payload: RegisterEmployeePayload,
): Promise<RegisterResponse> {
	const data = await authenticatedAuthPost<RegisterResponse>(
		"/api/auth/register/employee",
		{
			name: payload.name.trim(),
			email: payload.email.trim(),
			password: payload.password,
			department: payload.department,
			designation: payload.designation.trim(),
			location: payload.location.map((loc) => ({
				country: loc.country.trim().toLowerCase(),
				state: loc.state.trim().toLowerCase(),
				city: loc.city.trim().toLowerCase(),
			})),
		},
	);

	assertMessageResponse(data);
	return data;
}

export async function registerAdmin(
	payload: RegisterAdminPayload,
): Promise<RegisterResponse> {
	const data = await authenticatedAuthPost<RegisterResponse>(
		"/api/auth/register/admin",
		{
			name: payload.name.trim(),
			email: payload.email.trim(),
			password: payload.password,
		},
	);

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
