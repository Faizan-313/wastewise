import { ConfigurationError, getApiBaseUrl } from "@/lib/env";

export interface BackendErrorPayload {
	error?: {
		code?: string;
		message?: string;
		requestId?: string;
	};
	message?: string;
}

export class ApiError extends Error {
	readonly status: number;
	readonly code: string;
	readonly isNetworkError: boolean;

	constructor(options: {
		status: number;
		code: string;
		message: string;
		isNetworkError?: boolean;
	}) {
		super(options.message);
		this.name = "ApiError";
		this.status = options.status;
		this.code = options.code;
		this.isNetworkError = options.isNetworkError ?? false;
	}
}

interface ApiRequestOptions extends Omit<RequestInit, "body"> {
	body?: unknown;
	timeoutMs?: number;
}

function normalizeEndpoint(endpoint: string): string {
	return endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function extractSafeErrorDetails(
	payload: unknown,
	status: number,
): { code: string; message: string } {
	if (isRecord(payload)) {
		const nestedError = payload.error;
		if (isRecord(nestedError)) {
			const code =
				typeof nestedError.code === "string"
					? nestedError.code
					: `HTTP_${status}`;
			const message =
				typeof nestedError.message === "string" &&
				nestedError.message.trim().length > 0
					? nestedError.message.trim()
					: "";
			if (message) {
				return { code, message };
			}
		}

		if (
			typeof payload.message === "string" &&
			payload.message.trim().length > 0
		) {
			return {
				code: `HTTP_${status}`,
				message: payload.message.trim(),
			};
		}
	}

	return {
		code: `HTTP_${status}`,
		message:
			status >= 500
				? "The server encountered an unexpected error. Please try again later."
				: "Your request could not be completed. Please try again.",
	};
}

export async function apiRequest<T>(
	endpoint: string,
	options: ApiRequestOptions = {},
): Promise<T> {
	const { body, headers, timeoutMs = 15000, signal, ...rest } = options;

	let baseUrl: string;
	try {
		baseUrl = getApiBaseUrl();
	} catch (error) {
		if (error instanceof ConfigurationError) {
			throw new ApiError({
				status: 0,
				code: "CONFIGURATION_ERROR",
				message:
					"Application configuration is incomplete. Please contact support.",
				isNetworkError: true,
			});
		}
		throw error;
	}

	const controller = new AbortController();
	const timeoutId = globalThis.setTimeout(() => controller.abort(), timeoutMs);

	const abortFromCaller = () => controller.abort();
	if (signal) {
		if (signal.aborted) {
			controller.abort();
		} else {
			signal.addEventListener("abort", abortFromCaller, { once: true });
		}
	}

	const requestHeaders = new Headers(headers);
	requestHeaders.set("Accept", "application/json");

	let serializedBody: BodyInit | undefined;
	if (body !== undefined) {
		if (body instanceof FormData || typeof body === "string") {
			serializedBody = body;
		} else {
			requestHeaders.set("Content-Type", "application/json");
			serializedBody = JSON.stringify(body);
		}
	}

	let response: Response;
	try {
		response = await fetch(`${baseUrl}${normalizeEndpoint(endpoint)}`, {
			...rest,
			headers: requestHeaders,
			body: serializedBody,
			credentials: "include",
			signal: controller.signal,
		});
	} catch (error) {
		globalThis.clearTimeout(timeoutId);
		if (signal) {
			signal.removeEventListener("abort", abortFromCaller);
		}

		if (error instanceof DOMException && error.name === "AbortError") {
			throw new ApiError({
				status: 0,
				code: "REQUEST_TIMEOUT",
				message:
					"The request took too long to complete. Please check your connection and try again.",
				isNetworkError: true,
			});
		}

		throw new ApiError({
			status: 0,
			code: "NETWORK_ERROR",
			message:
				"Unable to connect to the server. Please check your internet connection or try again shortly.",
			isNetworkError: true,
		});
	}

	globalThis.clearTimeout(timeoutId);
	if (signal) {
		signal.removeEventListener("abort", abortFromCaller);
	}

	const contentType = response.headers.get("content-type") ?? "";
	let parsedBody: unknown = null;
	const rawText = await response.text();

	if (rawText.trim().length > 0) {
		if (contentType.includes("application/json")) {
			try {
				parsedBody = JSON.parse(rawText) as unknown;
			} catch {
				throw new ApiError({
					status: response.status,
					code: "INVALID_RESPONSE",
					message:
						"Received an unexpected response from the server. Please try again.",
				});
			}
		} else {
			try {
				parsedBody = JSON.parse(rawText) as unknown;
			} catch {
				if (!response.ok) {
					throw new ApiError({
						status: response.status,
						code:
							response.status >= 500
								? "SERVER_UNAVAILABLE"
								: `HTTP_${response.status}`,
						message:
							response.status >= 500
								? "The service is temporarily unavailable. Please try again in a moment."
								: "Request failed. Please verify your input and try again.",
					});
				}

				throw new ApiError({
					status: response.status,
					code: "INVALID_RESPONSE",
					message:
						"Received an unexpected response format from the server.",
				});
			}
		}
	}

	if (!response.ok) {
		const { code, message } = extractSafeErrorDetails(
			parsedBody,
			response.status,
		);
		throw new ApiError({
			status: response.status,
			code,
			message,
		});
	}

	if (parsedBody === null || !isRecord(parsedBody)) {
		throw new ApiError({
			status: response.status,
			code: "INVALID_RESPONSE",
			message:
				"Received an unexpected response format from the server.",
		});
	}

	return parsedBody as T;
}
