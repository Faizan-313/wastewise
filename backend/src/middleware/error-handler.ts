import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import multer from "multer";
import type { ErrorRequestHandler } from "express";

import { HttpError } from "../lib/http-error.js";

function mapKnownError(error: unknown): HttpError | null {
	if (error instanceof HttpError) {
		return error;
	}

	if (error instanceof multer.MulterError) {
		if (error.code === "LIMIT_FILE_SIZE") {
			return new HttpError(
				413,
				"FILE_TOO_LARGE",
				"Uploaded file exceeds the maximum allowed size",
			);
		}
		return new HttpError(400, "BAD_REQUEST", "Invalid file upload");
	}

	if (error instanceof mongoose.Error.ValidationError) {
		return new HttpError(400, "VALIDATION_ERROR", "Invalid request data");
	}

	if (error instanceof mongoose.Error.CastError) {
		return new HttpError(400, "BAD_REQUEST", "Invalid identifier format");
	}

	if (
		typeof error === "object" &&
		error !== null &&
		"code" in error &&
		error.code === 11000
	) {
		return new HttpError(
			409,
			"CONFLICT",
			"A record with the provided unique value already exists",
		);
	}

	if (
		typeof error === "object" &&
		error !== null &&
		"status" in error &&
		typeof error.status === "number" &&
		error.status >= 400 &&
		error.status < 500
	) {
		return new HttpError(error.status, "BAD_REQUEST", "Invalid request");
	}

	return null;
}

export const errorHandler: ErrorRequestHandler = (
	error: unknown,
	_request,
	response,
	_next,
) => {
	const mapped = mapKnownError(error);
	const safeStatusCode =
		mapped && mapped.statusCode >= 400 && mapped.statusCode < 600
			? mapped.statusCode
			: 500;
	const code =
		mapped && safeStatusCode < 500 ? mapped.code : "INTERNAL_SERVER_ERROR";
	const message =
		mapped && safeStatusCode < 500
			? mapped.message
			: "An unexpected error occurred";
	const requestId = randomUUID();

	if (safeStatusCode >= 500) {
		console.error("Request failed", { requestId, error });
	} else {
		console.warn("Request rejected", {
			requestId,
			statusCode: safeStatusCode,
			code,
		});
	}

	response.status(safeStatusCode).json({
		error: {
			code,
			message,
			requestId,
		},
	});
};
