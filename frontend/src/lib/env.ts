export class ConfigurationError extends Error {
	constructor(message: string) {
		super(message);
		this.name = "ConfigurationError";
	}
}

export function getApiBaseUrl(): string {
	const raw = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
	if (!raw) {
		throw new ConfigurationError(
			"API base URL is not configured. Set NEXT_PUBLIC_API_BASE_URL in your environment.",
		);
	}

	return raw.replace(/\/+$/, "");
}
