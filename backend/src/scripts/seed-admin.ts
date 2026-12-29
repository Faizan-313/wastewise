import "dotenv/config.js";
import mongoose from "mongoose";

import { connectDatabase } from "../config/db.config.js";
import User from "../models/user.model.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const validatePasswordStrength = (password: string): boolean =>
	password.length >= 8 &&
	password.length <= 64 &&
	/[A-Z]/.test(password) &&
	/[a-z]/.test(password) &&
	/[0-9]/.test(password) &&
	/[!@#$%^&*(),.?":{}|<>]/.test(password);

/**
 * One-time CLI script to bootstrap the initial WasteWise admin account.
 *
 * Usage:
 *   run: npm run seed:admin
 *
 * Safety guarantees:
 * - Reads credentials strictly from environment variables.
 * - Exits without modifying data if any admin account already exists.
 * - Refuses to overwrite or escalate an existing account with the same email.
 * - Saves through the User model so pre-save bcrypt hashing always runs.
 * - Always disconnects from MongoDB in finally.
 * - Never mounted as an HTTP route.
 */
async function seedInitialAdmin(): Promise<void> {
	const name = process.env.ADMIN_NAME?.trim();
	const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
	const password = process.env.ADMIN_PASSWORD;

	if (!name || !email || !password) {
		throw new Error(
			"ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD environment variables must all be set",
		);
	}

	if (!EMAIL_REGEX.test(email)) {
		throw new Error("ADMIN_EMAIL is not a valid email address");
	}

	if (!validatePasswordStrength(password)) {
		throw new Error(
			"ADMIN_PASSWORD must be 8-64 characters and include uppercase, lowercase, a digit, and a special character",
		);
	}

	await connectDatabase();

	try {
		const existingAdmin = await User.findOne({ role: "admin" }).select("_id email");
		if (existingAdmin) {
			console.info(
				"Seed skipped: an admin account already exists. This script only runs once to create the initial admin.",
			);
			return;
		}

		const existingEmailUser = await User.findOne({ email }).select("_id role");
		if (existingEmailUser) {
			throw new Error(
				"Cannot create initial admin: ADMIN_EMAIL is already registered to another account",
			);
		}

		const adminUser = new User({
			name,
			email,
			passwordHash: password,
			role: "admin",
		});
		await adminUser.save();

		console.info("Initial admin account created successfully.");
	} finally {
		if (mongoose.connection.readyState !== 0) {
			await mongoose.disconnect();
		}
	}
}

void seedInitialAdmin().catch((error: unknown) => {
	console.error(
		"Admin seed failed:",
		error instanceof Error ? error.message : error,
	);
	process.exitCode = 1;
});
