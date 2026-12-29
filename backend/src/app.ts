import cors from "cors";
import express from "express";
import helmet from "helmet";

import { connectRedis } from "./config/redis.config.js";
import { HttpError } from "./lib/http-error.js";
import { errorHandler } from "./middleware/error-handler.js";

import authRoutes from "./routes/auth.routes.js";
import conversationRoutes from "./routes/chat.routes.js";
import donationRoutes from "./routes/donation.routes.js";

export const app = express();

const getAllowedCorsOrigins = (): string[] =>
	(process.env.CORS_ORIGINS ?? "")
		.split(",")
		.map((origin) => origin.trim())
		.filter((origin) => origin.length > 0 && origin !== "*");

app.disable("x-powered-by");
app.use(helmet());
app.use(
	cors({
		origin(origin, callback) {
			// Non-browser clients (curl, server-to-server) send no Origin header.
			if (!origin) {
				callback(null, true);
				return;
			}
			const allowedOrigins = getAllowedCorsOrigins();
			callback(null, allowedOrigins.includes(origin));
		},
		credentials: true,
	}),
);

app.use(express.json({ limit: "1mb" }));
app.use((request, _response, next) => {
	if (!request.cookies) {
		const parsed: Record<string, string> = {};
		const cookieHeader = request.headers.cookie;
		if (cookieHeader) {
			for (const pair of cookieHeader.split(";")) {
				const idx = pair.indexOf("=");
				if (idx > 0) {
					const key = pair.slice(0, idx).trim();
					const val = pair.slice(idx + 1).trim();
					if (key) {
						try {
							parsed[key] = decodeURIComponent(val);
						} catch {
							parsed[key] = val;
						}
					}
				}
			}
		}
		request.cookies = parsed;
	}
	next();
});

void connectRedis();

app.get("/", (_request, response) => {
	response.status(200).json({ service: "wastewise-api", status: "ok" });
});

app.use("/api/conversation", conversationRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/donation", donationRoutes);

//@desc    Catch all unhandled routes
app.use((_request, _response, next) => {
	const error = new HttpError(404, "NOT_FOUND", "Route not found");
	next(error);
});

app.use(errorHandler);
