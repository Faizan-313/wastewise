import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import type { CookieOptions, RequestHandler, Response } from "express";

import { isValidLocationHierarchy } from "../constants/location.js";
import { HttpError } from "../lib/http-error.js";
import Employee, { EMPLOYEE_DEPARTMENTS } from "../models/employee.model.js";
import User from "../models/user.model.js";
import { hashRefreshToken, parseExpiryToMs } from "../utils/token.utils.js";

const DEFAULT_ACCESS_MAX_AGE_MS = 15 * 60 * 1000;
const DEFAULT_REFRESH_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BCRYPT_HASH_REGEX = /^\$2[aby]\$\d{2}\$.{53}$/;

let cachedDummyHash: string | undefined;

const getDummyPasswordHash = async (): Promise<string> => {
	const configured = process.env.DUMMY_PASSWORD_HASH;
	if (configured && BCRYPT_HASH_REGEX.test(configured)) {
		return configured;
	}
	if (!cachedDummyHash) {
		cachedDummyHash = await bcrypt.hash("wastewise-dummy-timing-check", 10);
	}
	return cachedDummyHash;
};

const getBaseCookieOptions = (): CookieOptions => {
	const isProduction = process.env.NODE_ENV === "production";
	return {
		httpOnly: true,
		secure: isProduction,
		sameSite: isProduction ? "none" : "lax",
		path: "/",
	};
};

const setAuthCookies = (
	res: Response,
	accessToken: string,
	refreshToken: string,
): void => {
	const base = getBaseCookieOptions();
	const accessMaxAge = parseExpiryToMs(
		process.env.ACCESS_TOKEN_EXPIRY,
		DEFAULT_ACCESS_MAX_AGE_MS,
	);
	const refreshMaxAge = parseExpiryToMs(
		process.env.REFRESH_TOKEN_EXPIRY,
		DEFAULT_REFRESH_MAX_AGE_MS,
	);

	res.cookie("accessToken", accessToken, { ...base, maxAge: accessMaxAge });
	res.cookie("refreshToken", refreshToken, { ...base, maxAge: refreshMaxAge });
};

const clearAuthCookies = (res: Response): void => {
	const base = getBaseCookieOptions();
	res.clearCookie("accessToken", base);
	res.clearCookie("refreshToken", base);
};

const isNonEmptyString = (value: unknown): value is string =>
	typeof value === "string" && value.trim().length > 0;

const validateEmail = (email: string): HttpError | null => {
	if (!EMAIL_REGEX.test(email.trim())) {
		return new HttpError(400, "BAD_REQUEST", "Invalid email format");
	}
	return null;
};

const validateEmailAndPassword = (
	email: string,
	password: string,
): HttpError | null => {
	const emailError = validateEmail(email);
	if (emailError) {
		return emailError;
	}
	if (
		password.length < 8 ||
		password.length > 64 ||
		!/[A-Z]/.test(password) ||
		!/[a-z]/.test(password) ||
		!/[0-9]/.test(password) ||
		!/[!@#$%^&*(),.?":{}|<>]/.test(password)
	) {
		return new HttpError(
			400,
			"BAD_REQUEST",
			"Password must be between 8 and 64 characters long and contain at least one uppercase letter, one lowercase letter, one digit, and one special character",
		);
	}
	return null;
};

type EmployeeLocationInput = {
	country: string;
	state: string;
	city: string;
};

const parseEmployeeLocations = (
	raw: unknown,
): EmployeeLocationInput[] | null => {
	if (!Array.isArray(raw) || raw.length === 0) {
		return null;
	}

	const normalized: EmployeeLocationInput[] = [];
	const seen = new Set<string>();

	for (const entry of raw) {
		if (typeof entry !== "object" || entry === null) {
			return null;
		}
		const candidate = entry as Record<string, unknown>;
		if (
			!isNonEmptyString(candidate.country) ||
			!isNonEmptyString(candidate.state) ||
			!isNonEmptyString(candidate.city)
		) {
			return null;
		}

		const country = candidate.country.trim().toLowerCase();
		const state = candidate.state.trim().toLowerCase();
		const city = candidate.city.trim().toLowerCase();

		if (!isValidLocationHierarchy(country, state, city)) {
			return null;
		}

		const key = `${country}|${state}|${city}`;
		if (!seen.has(key)) {
			seen.add(key);
			normalized.push({ country, state, city });
		}
	}

	return normalized.length > 0 ? normalized : null;
};

const isTransactionUnsupportedError = (error: unknown): boolean => {
	if (typeof error !== "object" || error === null) {
		return false;
	}
	const err = error as {
		code?: unknown;
		codeName?: unknown;
		message?: unknown;
		originalError?: unknown;
		errorResponse?: unknown;
	};
	const message =
		typeof err.message === "string" ? err.message.toLowerCase() : "";

	if (
		err.code === 20 ||
		err.codeName === "IllegalOperation" ||
		message.includes("replica set") ||
		message.includes("transaction numbers") ||
		message.includes("does not support retryable writes")
	) {
		return true;
	}

	return (
		isTransactionUnsupportedError(err.originalError) ||
		isTransactionUnsupportedError(err.errorResponse)
	);
};

// @desc  Handles the login request for all roles
// @route POST /api/auth/login
const login: RequestHandler = async (req, res, next) => {
	try {
		const body =
			typeof req.body === "object" && req.body !== null
				? (req.body as Record<string, unknown>)
				: {};
		const { email, password } = body;

		if (!isNonEmptyString(email) || !isNonEmptyString(password)) {
			return next(
				new HttpError(400, "BAD_REQUEST", "Email and password are required"),
			);
		}

		const emailError = validateEmail(email);
		if (emailError) {
			return next(emailError);
		}

		const user = await User.findOne({
			email: email.trim().toLowerCase(),
		}).select("+passwordHash");

		// Always compare against a real bcrypt hash when user is missing for timming attacks
		if (!user) {
			await bcrypt.compare(password, await getDummyPasswordHash());
			return next(
				new HttpError(401, "UNAUTHORIZED", "Invalid email or password"),
			);
		}

		const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
		if (!isPasswordValid) {
			return next(
				new HttpError(401, "UNAUTHORIZED", "Invalid email or password"),
			);
		}

		const accessToken = user.generateAccessToken();
		const refreshToken = user.generateRefreshToken();
		user.refreshToken = hashRefreshToken(refreshToken);
		await user.save({ validateBeforeSave: false });

		setAuthCookies(res, accessToken, refreshToken);
		return res.status(200).json({
			message: "Logged in successfully",
			user: {
				id: String(user._id),
				name: user.name,
				email: user.email,
				role: user.role,
			},
		});
	} catch (error) {
		return next(error);
	}
};

// @desc  Handles public user registration
// @route POST /api/auth/register
const register: RequestHandler = async (req, res, next) => {
	try {
		const body =
			typeof req.body === "object" && req.body !== null
				? (req.body as Record<string, unknown>)
				: {};
		const { name, email, password } = body;

		if (
			!isNonEmptyString(name) ||
			!isNonEmptyString(email) ||
			!isNonEmptyString(password)
		) {
			return next(
				new HttpError(
					400,
					"BAD_REQUEST",
					"name, email and password are required",
				),
			);
		}

		const emailPasswordError = validateEmailAndPassword(email, password);
		if (emailPasswordError) {
			return next(emailPasswordError);
		}

		const normalizedEmail = email.trim().toLowerCase();
		const existingUser = await User.findOne({ email: normalizedEmail });
		if (existingUser) {
			return next(
				new HttpError(409, "CONFLICT", "Email is already registered"),
			);
		}

		const newUser = new User({
			name: name.trim(),
			email: normalizedEmail,
			passwordHash: password,
		});

		await newUser.save();
		return res.status(201).json({ message: "User registered successfully" });
	} catch (error) {
		return next(error);
	}
};

// @desc  Handles employee registration by admin or active HR employee
// @route POST /api/auth/register/employee
const registerEmployee: RequestHandler = async (req, res, next) => {
	try {
		const userId = req.user?.id;
		if (!userId) {
			return next(new HttpError(401, "UNAUTHORIZED", "Unauthorized"));
		}

		const actor = await User.findById(userId);
		if (!actor || !["admin", "employee"].includes(actor.role)) {
			return next(
				new HttpError(
					403,
					"FORBIDDEN",
					"User is not authorized to register employees",
				),
			);
		}

		if (actor.role === "employee") {
			const actorEmployee = await Employee.findOne({ employeeId: actor._id });
			if (
				!actorEmployee ||
				!actorEmployee.isActive ||
				actorEmployee.department !== "human resources"
			) {
				return next(
					new HttpError(
						403,
						"FORBIDDEN",
						"User is not authorized to register employees",
					),
				);
			}
		}

		const body =
			typeof req.body === "object" && req.body !== null
				? (req.body as Record<string, unknown>)
				: {};
		const { name, email, password, department, designation, location } = body;

		if (
			!isNonEmptyString(name) ||
			!isNonEmptyString(email) ||
			!isNonEmptyString(password) ||
			!isNonEmptyString(department) ||
			!isNonEmptyString(designation)
		) {
			return next(
				new HttpError(
					400,
					"BAD_REQUEST",
					"name, email, password, department, designation, and location are required",
				),
			);
		}

		const emailPasswordError = validateEmailAndPassword(email, password);
		if (emailPasswordError) {
			return next(emailPasswordError);
		}

		const normalizedDepartment = department.trim().toLowerCase();
		if (
			!EMPLOYEE_DEPARTMENTS.includes(
				normalizedDepartment as (typeof EMPLOYEE_DEPARTMENTS)[number],
			)
		) {
			return next(new HttpError(400, "BAD_REQUEST", "Invalid department"));
		}

		const parsedLocations = parseEmployeeLocations(location);
		if (!parsedLocations) {
			return next(
				new HttpError(
					400,
					"BAD_REQUEST",
					"Provide at least one valid assigned location with matching country, state, and city",
				),
			);
		}

		const normalizedEmail = email.trim().toLowerCase();
		const existingUser = await User.findOne({ email: normalizedEmail });
		if (existingUser) {
			return next(
				new HttpError(409, "CONFLICT", "Email is already registered"),
			);
		}

		const userData = {
			name: name.trim(),
			email: normalizedEmail,
			passwordHash: password,
			role: "employee" as const,
		};
		const employeeData = {
			department: normalizedDepartment,
			designation: designation.trim().toLowerCase(),
			location: parsedLocations,
			isActive: true,
		};

		const session = await mongoose.startSession();
		try {
			await session.withTransaction(async () => {
				const newUser = new User(userData);
				await newUser.save({ session });

				const newEmployee = new Employee({
					employeeId: newUser._id,
					...employeeData,
				});
				await newEmployee.save({ session });
			});
		} catch (txError) {
			if (!isTransactionUnsupportedError(txError)) {
				throw txError;
			}

			// Fallback for standalone MongoDB instances that do not support transactions.
			const newUser = new User(userData);
			await newUser.save();
			try {
				const newEmployee = new Employee({
					employeeId: newUser._id,
					...employeeData,
				});
				await newEmployee.save();
			} catch (employeeError) {
				await User.findByIdAndDelete(newUser._id);
				throw employeeError;
			}
		} finally {
			await session.endSession();
		}

		return res
			.status(201)
			.json({ message: "Employee registered successfully" });
	} catch (error) {
		return next(error);
	}
};

// @desc  Handles admin registration by an existing admin
// @route POST /api/auth/register/admin
const registerAdmin: RequestHandler = async (req, res, next) => {
	try {
		const userId = req.user?.id;
		if (!userId) {
			return next(new HttpError(401, "UNAUTHORIZED", "Unauthorized"));
		}

		const actor = await User.findById(userId);
		if (!actor || actor.role !== "admin") {
			return next(
				new HttpError(
					403,
					"FORBIDDEN",
					"User is not authorized to register admins",
				),
			);
		}

		const body =
			typeof req.body === "object" && req.body !== null
				? (req.body as Record<string, unknown>)
				: {};
		const { name, email, password } = body;

		if (
			!isNonEmptyString(name) ||
			!isNonEmptyString(email) ||
			!isNonEmptyString(password)
		) {
			return next(
				new HttpError(400, "BAD_REQUEST", "All fields are required"),
			);
		}

		const emailPasswordError = validateEmailAndPassword(email, password);
		if (emailPasswordError) {
			return next(emailPasswordError);
		}

		const normalizedEmail = email.trim().toLowerCase();
		const existingUser = await User.findOne({ email: normalizedEmail });
		if (existingUser) {
			return next(
				new HttpError(409, "CONFLICT", "Email is already registered"),
			);
		}

		const newAdmin = new User({
			name: name.trim(),
			email: normalizedEmail,
			passwordHash: password,
			role: "admin",
		});

		await newAdmin.save();
		return res.status(201).json({
			message: "Admin registered successfully",
		});
	} catch (error) {
		return next(error);
	}
};

// @desc  Handles logout and revokes refresh token
// @route POST /api/auth/logout
const logout: RequestHandler = async (req, res, next) => {
	try {
		const refreshToken =
			typeof req.cookies?.refreshToken === "string"
				? req.cookies.refreshToken
				: "";

		clearAuthCookies(res);

		if (!refreshToken) {
			return next(
				new HttpError(
					401,
					"UNAUTHORIZED",
					"Refresh token is required for logout",
				),
			);
		}

		const tokenHash = hashRefreshToken(refreshToken);
		const user = await User.findOneAndUpdate(
			{ refreshToken: tokenHash },
			{ $set: { refreshToken: null } },
            { returnDocument: 'after' },
		);

		if (!user) {
			return next(new HttpError(401, "UNAUTHORIZED", "Invalid request"));
		}

		return res.status(200).json({ message: "Logged out successfully" });
	} catch (error) {
		return next(error);
	}
};

// @desc  Verifies and atomically rotates auth tokens using the refresh token
// @route POST /api/auth/refresh
const refreshTokens: RequestHandler = async (req, res, next) => {
	try {
		const refreshToken =
			typeof req.cookies?.refreshToken === "string"
				? req.cookies.refreshToken
				: "";

		if (!refreshToken) {
			clearAuthCookies(res);
			return next(
				new HttpError(401, "UNAUTHORIZED", "Refresh token is required"),
			);
		}

		const secret = process.env.REFRESH_TOKEN_SECRET;
		if (!secret) {
			console.error("REFRESH_TOKEN_SECRET is not configured");
			return next(
				new HttpError(
					500,
					"INTERNAL_SERVER_ERROR",
					"Authentication is unavailable",
				),
			);
		}

		let payload: jwt.JwtPayload;
		try {
			const decoded = jwt.verify(refreshToken, secret, {
				algorithms: ["HS256"],
			});
			if (
				typeof decoded !== "object" ||
				decoded === null ||
				typeof decoded._id !== "string" ||
				!mongoose.isValidObjectId(decoded._id)
			) {
				clearAuthCookies(res);
				return next(
					new HttpError(401, "UNAUTHORIZED", "Invalid refresh token"),
				);
			}
			payload = decoded;
		} catch {
			clearAuthCookies(res);
			return next(
				new HttpError(401, "UNAUTHORIZED", "Invalid or expired refresh token"),
			);
		}

		const user = await User.findById(payload._id).select("+refreshToken");
		const oldHash = hashRefreshToken(refreshToken);
		if (!user || !user.refreshToken || user.refreshToken !== oldHash) {
			clearAuthCookies(res);
			return next(
				new HttpError(401, "UNAUTHORIZED", "Invalid or revoked refresh token"),
			);
		}

		const newAccessToken = user.generateAccessToken();
		const newRefreshToken = user.generateRefreshToken();
		const newHash = hashRefreshToken(newRefreshToken);

		// Atomic rotation 
		const rotated = await User.findOneAndUpdate(
			{ _id: user._id, refreshToken: oldHash },
			{ $set: { refreshToken: newHash } },
			{ returnDocument: 'after' },
		);

		if (!rotated) {
			clearAuthCookies(res);
			return next(
				new HttpError(401, "UNAUTHORIZED", "Refresh token has already been used"),
			);
		}

		setAuthCookies(res, newAccessToken, newRefreshToken);
		return res.status(200).json({ message: "Tokens refreshed successfully" });
	} catch (error) {
		return next(error);
	}
};

export {
	login,
	register,
	registerEmployee,
	registerAdmin,
	logout,
	refreshTokens,
};
