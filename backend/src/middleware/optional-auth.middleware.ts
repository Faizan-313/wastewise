import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import type { RequestHandler } from "express";

import { HttpError } from "../lib/http-error.js";

const VALID_ROLES = new Set(["admin", "employee", "user"]);

export const optionalAuth: RequestHandler = (req, _res, next) => {
	const authorization = req.get("authorization");
	const bearerMatch = authorization?.match(/^Bearer\s+(.+)$/i);
	const bearerToken = bearerMatch?.[1]?.trim();
	const cookieToken = req.cookies?.accessToken;

	if (authorization && !bearerToken) {
		return next(new HttpError(401, "UNAUTHORIZED", "Invalid authorization header"));
	}

	if (bearerToken && cookieToken && bearerToken !== cookieToken) {
		return next(new HttpError(401, "UNAUTHORIZED", "Conflicting access tokens"));
	}

	const token = bearerToken || cookieToken;
	if (!token) {
		return next();
	}

	const secret = process.env.ACCESS_TOKEN_SECRET;
	if (!secret) {
		console.error("ACCESS_TOKEN_SECRET is not configured");
		return next(new HttpError(500, "INTERNAL_SERVER_ERROR", "Authentication is unavailable"));
	}

	try {
		const payload = jwt.verify(token, secret, { algorithms: ["HS256"] });
		if (
			typeof payload !== "object" ||
			payload === null ||
			typeof payload._id !== "string" ||
			!mongoose.isValidObjectId(payload._id)
		) {
			return next(new HttpError(401, "UNAUTHORIZED", "Invalid access token"));
		}

		const role =
			typeof payload.role === "string" && VALID_ROLES.has(payload.role)
				? (payload.role as "admin" | "employee" | "user")
				: undefined;

		req.user = role ? { id: payload._id, role } : { id: payload._id };
		return next();
	} catch {
		return next(new HttpError(401, "UNAUTHORIZED", "Invalid or expired access token"));
	}
};
