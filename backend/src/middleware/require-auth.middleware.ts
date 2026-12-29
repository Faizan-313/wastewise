import type { RequestHandler } from "express";

import { HttpError } from "../lib/http-error.js";
import { optionalAuth } from "./optional-auth.middleware.js";

/**
 * Requires a valid access token and populates req.user.
 * Reuses optionalAuth so JWT verification logic lives in one place.
 */
export const requireAuth: RequestHandler = (req, res, next) => {
	optionalAuth(req, res, (error?: unknown) => {
		if (error) {
			return next(error);
		}
		if (!req.user?.id) {
			return next(
				new HttpError(401, "UNAUTHORIZED", "Authentication required"),
			);
		}
		return next();
	});
};
