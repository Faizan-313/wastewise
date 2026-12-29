import { createHash } from "node:crypto";

/**
 * Deterministic SHA-256 hash for storing refresh tokens in MongoDB.
 * Plaintext JWTs are never persisted, so a read-only database leak cannot
 * be replayed against /api/auth/refresh.
 */
export function hashRefreshToken(token: string): string {
	return createHash("sha256").update(token).digest("hex");
}

const DURATION_UNITS_MS: Record<string, number> = {
	ms: 1,
	s: 1000,
	m: 60 * 1000,
	h: 60 * 60 * 1000,
	d: 24 * 60 * 60 * 1000,
};

/**
 * Parses JWT-style expiry strings (e.g. "15m", "7d", "3600s", or numeric seconds)
 * into milliseconds for matching cookie maxAge attributes.
 */
export function parseExpiryToMs(
	value: string | undefined,
	fallbackMs: number,
): number {
	if (!value) {
		return fallbackMs;
	}

	const trimmed = value.trim();
	if (/^\d+$/.test(trimmed)) {
		const seconds = Number(trimmed);
		return Number.isFinite(seconds) && seconds > 0
			? seconds * 1000
			: fallbackMs;
	}

	const match = trimmed.match(/^(\d+)\s*(ms|s|m|h|d)$/i);
	if (!match) {
		return fallbackMs;
	}

	const amount = Number(match[1]);
	const unit = match[2]?.toLowerCase();
	const multiplier = unit ? DURATION_UNITS_MS[unit] : undefined;
	if (!Number.isFinite(amount) || amount <= 0 || !multiplier) {
		return fallbackMs;
	}

	return amount * multiplier;
}
