import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";

import type { IUser } from "../types/schema.types.js";

interface IUserMethods {
	generateAccessToken(): string;
	generateRefreshToken(): string;
}

const getBcryptSaltRounds = (): number => {
	const raw = process.env.BCRYPT_SALT_ROUNDS;
	if (!raw) {
		return 10;
	}
	const parsed = Number.parseInt(raw, 10);
	if (!Number.isInteger(parsed) || parsed < 10 || parsed > 14) {
		console.warn(
			"Invalid BCRYPT_SALT_ROUNDS configured; falling back to 10",
		);
		return 10;
	}
	return parsed;
};

const userSchema = new mongoose.Schema<
	IUser,
	mongoose.Model<IUser, object, IUserMethods>,
	IUserMethods
>(
	{
		name: { type: String, required: true, trim: true },
		email: {
			type: String,
			required: true,
			unique: true,
			trim: true,
			lowercase: true,
		},
		passwordHash: { type: String, required: true, select: false },
		role: {
			type: String,
			enum: ["admin", "employee", "user"],
			default: "user",
		},
		refreshToken: { type: String, default: null, select: false },
	},
	{
		timestamps: true,
	},
);

userSchema.pre("save", async function () {
	if (this.isModified("passwordHash")) {
		this.passwordHash = await bcrypt.hash(
			this.passwordHash,
			getBcryptSaltRounds(),
		);
	}
});

userSchema.methods.generateAccessToken = function () {
	const secret = process.env.ACCESS_TOKEN_SECRET;
	const expiresIn = process.env.ACCESS_TOKEN_EXPIRY;
	if (!secret || !expiresIn) {
		throw new Error("Access token secret and expiry must be configured");
	}

	return jwt.sign(
		{
			_id: String(this._id),
			email: this.email,
			role: this.role,
		},
		secret,
		{
			algorithm: "HS256",
			expiresIn: expiresIn as NonNullable<jwt.SignOptions["expiresIn"]>,
		},
	);
};

userSchema.methods.generateRefreshToken = function () {
	const secret = process.env.REFRESH_TOKEN_SECRET;
	const expiresIn = process.env.REFRESH_TOKEN_EXPIRY;
	if (!secret || !expiresIn) {
		throw new Error("Refresh token secret and expiry must be configured");
	}

	return jwt.sign(
		{
			_id: String(this._id),
		},
		secret,
		{
			algorithm: "HS256",
			expiresIn: expiresIn as NonNullable<jwt.SignOptions["expiresIn"]>,
		},
	);
};

const User = mongoose.model("User", userSchema);

export default User;
