import mongoose from "mongoose";
import type { RequestHandler } from "express";

import { isValidLocationHierarchy } from "../constants/location.js";
import { HttpError } from "../lib/http-error.js";
import Donation, {
	DONATION_CONDITION_TYPES,
	DONATION_ITEM_TYPES,
	DONATION_STATUSES,
	type DonationConditionType,
	type DonationItemType,
	type DonationStatus,
} from "../models/donation.model.js";
import Employee from "../models/employee.model.js";
import User from "../models/user.model.js";
import { analyzeDonation } from "../services/ai.service.js";
import { isValidImage } from "../utils/upload-validation.utils.js";

const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;

type LocationInput = {
	country: string;
	state: string;
	city: string;
	zipCode: string;
	area: string;
	street: string;
	houseNumber: string;
	landmark: string;
};

const ALLOWED_STATUS_TRANSITIONS: Readonly<
	Record<DonationStatus, readonly DonationStatus[]>
> = {
	pending: ["pickedUp", "rejected"],
	pickedUp: ["processing", "return processing"],
	processing: ["accepted", "rejected", "return processing"],
	accepted: [],
	rejected: ["return processing"],
	"return processing": ["returned"],
	returned: [],
};

const isNonEmptyString = (value: unknown): value is string =>
	typeof value === "string" && value.trim().length > 0;

const isDonationStatus = (status: unknown): status is DonationStatus =>
	typeof status === "string" &&
	DONATION_STATUSES.includes(status as DonationStatus);

const isDonationItemType = (value: unknown): value is DonationItemType =>
	typeof value === "string" &&
	DONATION_ITEM_TYPES.includes(value as DonationItemType);

const isDonationConditionType = (
	value: unknown,
): value is DonationConditionType =>
	typeof value === "string" &&
	DONATION_CONDITION_TYPES.includes(value as DonationConditionType);

const parsePositiveInteger = (value: unknown): number | null => {
	const num =
		typeof value === "number"
			? value
			: typeof value === "string" && value.trim() !== ""
				? Number(value)
				: NaN;
	return Number.isInteger(num) && num > 0 ? num : null;
};

const parseNonNegativeNumber = (value: unknown): number | null => {
	const num =
		typeof value === "number"
			? value
			: typeof value === "string" && value.trim() !== ""
				? Number(value)
				: NaN;
	return Number.isFinite(num) && num >= 0 ? num : null;
};

const parseLocation = (raw: unknown): LocationInput | null => {
	let value = raw;
	if (typeof value === "string") {
		try {
			value = JSON.parse(value) as unknown;
		} catch {
			return null;
		}
	}

	if (typeof value !== "object" || value === null || Array.isArray(value)) {
		return null;
	}

	const loc = value as Record<string, unknown>;
	const requiredKeys = [
		"country",
		"state",
		"city",
		"zipCode",
		"area",
		"street",
		"houseNumber",
		"landmark",
	] as const;

	for (const key of requiredKeys) {
		if (!isNonEmptyString(loc[key])) {
			return null;
		}
	}

	return {
		country: (loc.country as string).trim().toLowerCase(),
		state: (loc.state as string).trim().toLowerCase(),
		city: (loc.city as string).trim().toLowerCase(),
		zipCode: (loc.zipCode as string).trim().toLowerCase(),
		area: (loc.area as string).trim().toLowerCase(),
		street: (loc.street as string).trim().toLowerCase(),
		houseNumber: (loc.houseNumber as string).trim().toLowerCase(),
		landmark: (loc.landmark as string).trim().toLowerCase(),
	};
};

// @desc  Submit a new donation item
// @route POST /api/donation
const donation: RequestHandler = async (req, res, next) => {
	try {
		const userId = req.user?.id;
		if (!userId) {
			return next(new HttpError(401, "UNAUTHORIZED", "User not authenticated"));
		}

		const body =
			typeof req.body === "object" && req.body !== null
				? (req.body as Record<string, unknown>)
				: {};

		const files = Array.isArray(req.files) ? req.files : [];
		if (files.length > 1) {
			return next(
				new HttpError(400, "BAD_REQUEST", "Provide at most one image file"),
			);
		}

		const imageFile = files[0];
		if (imageFile && !isValidImage(imageFile)) {
			return next(
				new HttpError(
					415,
					"INVALID_IMAGE",
					"The uploaded image file is invalid or unsupported",
				),
			);
		}

		const {
			itemType: rawItemType,
			conditionType: rawConditionType,
			conditionDescription: rawConditionDescription,
			quantity: rawQuantity,
			location: rawLocation,
			age: rawAge,
		} = body;

		if (
			!isNonEmptyString(rawItemType) ||
			!isNonEmptyString(rawConditionType) ||
			!isNonEmptyString(rawConditionDescription)
		) {
			return next(
				new HttpError(400, "BAD_REQUEST", "Missing required fields"),
			);
		}

		const itemType = rawItemType.trim().toLowerCase();
		const conditionType = rawConditionType.trim().toLowerCase();
		const conditionDescription = rawConditionDescription.trim();

		if (!isDonationItemType(itemType)) {
			return next(new HttpError(400, "BAD_REQUEST", "Invalid itemType"));
		}
		if (!isDonationConditionType(conditionType)) {
			return next(new HttpError(400, "BAD_REQUEST", "Invalid conditionType"));
		}

		const quantity = parsePositiveInteger(rawQuantity);
		if (quantity === null) {
			return next(
				new HttpError(
					400,
					"BAD_REQUEST",
					"quantity must be a positive integer",
				),
			);
		}

		const age = parseNonNegativeNumber(rawAge);
		if (age === null) {
			return next(
				new HttpError(
					400,
					"BAD_REQUEST",
					"age must be a non-negative number",
				),
			);
		}

		const location = parseLocation(rawLocation);
		if (!location) {
			return next(
				new HttpError(
					400,
					"BAD_REQUEST",
					"Missing or invalid required location fields",
				),
			);
		}

		if (
			!isValidLocationHierarchy(
				location.country,
				location.state,
				location.city,
			)
		) {
			return next(
				new HttpError(
					400,
					"INVALID_LOCATION",
					"We are unable to accept donations from this location at the moment. Please check back later or contact support for assistance.",
				),
			);
		}

		const oneWeekAgo = new Date(Date.now() - ONE_WEEK_MS);
		const existingDonation = await Donation.findOne({
			userId,
			donations: {
				$elemMatch: {
					itemType,
					conditionType,
					quantity,
					age,
					"location.country": location.country,
					"location.state": location.state,
					"location.city": location.city,
					"location.zipCode": location.zipCode,
					"location.area": location.area,
					"location.street": location.street,
					"location.houseNumber": location.houseNumber,
					"location.landmark": location.landmark,
					createdAt: { $gte: oneWeekAgo },
				},
			},
		});

		if (existingDonation) {
			return next(
				new HttpError(
					409,
					"INVALID_DONATION",
					"Please wait one week from the previous matching donation before submitting the same item again",
				),
			);
		}

		const imageInput = imageFile
			? {
					mimeType: imageFile.mimetype,
					data: imageFile.buffer.toString("base64"),
				}
			: null;

		const aiResponse = await analyzeDonation(
			itemType,
			conditionType,
			conditionDescription,
			imageInput,
		);
		if (aiResponse.status === "error") {
			return next(
				new HttpError(502, "AI_SERVICE_ERROR", aiResponse.message),
			);
		}

		if (aiResponse.data.match === false) {
			return next(
				new HttpError(
					400,
					"IMAGE_AND_DETAIL_MISMATCH",
					aiResponse.data.reason ||
						"Image and donation details do not match",
				),
			);
		}

		const newDonation = new Donation({
			userId,
			donations: [
				{
					itemType,
					conditionType,
					conditionDescription,
					quantity,
					location,
					age,
					status: "pending",
					createdAt: new Date(),
				},
			],
		});

		await newDonation.save();
		const createdItem = newDonation.donations[0];

		return res.status(201).json({
			message: "Donation submitted successfully",
			donationId: newDonation._id,
			itemId: createdItem?._id,
		});
	} catch (error) {
		return next(error);
	}
};

// @desc  Update the status of a specific donation item
// @route PATCH /api/donation/:donationId/items/:itemId/status
const donationStatusUpdate: RequestHandler = async (req, res, next) => {
	try {
		const userId = req.user?.id;
		if (!userId) {
			return next(new HttpError(401, "UNAUTHORIZED", "User not authenticated"));
		}

		const user = await User.findById(userId);
		if (!user || !["admin", "employee"].includes(user.role)) {
			return next(
				new HttpError(
					403,
					"FORBIDDEN",
					"User is not authorized to update donation status",
				),
			);
		}

		let employeeDoc = null;
		if (user.role === "employee") {
			employeeDoc = await Employee.findOne({ employeeId: user._id });
			if (
				!employeeDoc ||
				!employeeDoc.isActive ||
				employeeDoc.department !== "donation"
			) {
				return next(
					new HttpError(
						403,
						"FORBIDDEN",
						"User is not authorized to update donation status",
					),
				);
			}
		}

		const body =
			typeof req.body === "object" && req.body !== null
				? (req.body as Record<string, unknown>)
				: {};

		const donationId = typeof req.params.donationId === "string" ? req.params.donationId : "";
		if (!mongoose.isValidObjectId(donationId)) {
			return next(new HttpError(400, "BAD_REQUEST", "Invalid donationId"));
		}

		const rawItemId =
			typeof req.params.itemId === "string"
				? req.params.itemId
				: typeof body.itemId === "string"
					? body.itemId
					: undefined;
		if (rawItemId !== undefined && !mongoose.isValidObjectId(rawItemId)) {
			return next(new HttpError(400, "BAD_REQUEST", "Invalid itemId"));
		}

		const rawStatus =
			typeof body.status === "string"
				? body.status
				: typeof req.params.status === "string"
					? req.params.status
					: undefined;
		if (!isDonationStatus(rawStatus)) {
			return next(
				new HttpError(400, "BAD_REQUEST", "Invalid or missing donation status"),
			);
		}
		const nextStatus: DonationStatus = rawStatus;

		const donationDoc = await Donation.findById(donationId);
		if (!donationDoc) {
			return next(
				new HttpError(404, "NOT_FOUND", "Donation record not found"),
			);
		}

		let targetItem;
		if (rawItemId) {
			targetItem = donationDoc.donations.find(
				(item) => String(item._id) === rawItemId,
			);
		} else if (donationDoc.donations.length === 1) {
			targetItem = donationDoc.donations[0];
		} else {
			return next(
				new HttpError(
					400,
					"BAD_REQUEST",
					"itemId is required when updating a record with multiple donations",
				),
			);
		}

		if (!targetItem) {
			return next(
				new HttpError(404, "NOT_FOUND", "Donation item not found"),
			);
		}

		// Enforce assigned working-location restriction for employees (admins bypass).
		if (user.role === "employee" && employeeDoc) {
			const itemLoc = targetItem.location;
			const isLocationAssigned = employeeDoc.location.some(
				(assigned) =>
					assigned.country === itemLoc.country &&
					assigned.state === itemLoc.state &&
					assigned.city === itemLoc.city,
			);
			if (!isLocationAssigned) {
				return next(
					new HttpError(
						403,
						"FORBIDDEN",
						"Employee is not assigned to this donation's location",
					),
				);
			}
		}

		const currentStatus = targetItem.status as DonationStatus;
		if (currentStatus === nextStatus) {
			return next(
				new HttpError(
					400,
					"BAD_REQUEST",
					"Donation item is already in the requested status",
				),
			);
		}

		const allowedNext = ALLOWED_STATUS_TRANSITIONS[currentStatus] ?? [];
		if (!allowedNext.includes(nextStatus)) {
			return next(
				new HttpError(
					409,
					"INVALID_STATUS_TRANSITION",
					`Cannot transition donation from "${currentStatus}" to "${nextStatus}"`,
				),
			);
		}

		// Atomic conditional update prevents lost-update races across concurrent requests.
		const updatedDoc = await Donation.findOneAndUpdate(
			{
				_id: donationDoc._id,
				donations: {
					$elemMatch: {
						_id: targetItem._id,
						status: currentStatus,
					},
				},
			},
			{
				$set: { "donations.$.status": nextStatus },
			},
            { returnDocument: 'after' },
		);

		if (!updatedDoc) {
			return next(
				new HttpError(
					409,
					"CONFLICT",
					"Donation status was modified by another request. Please refresh and try again.",
				),
			);
		}

		return res.status(200).json({
			message: "Donation status updated successfully",
			donationId: updatedDoc._id,
			itemId: targetItem._id,
			newStatus: nextStatus,
		});
	} catch (error) {
		return next(error);
	}
};

export { donation, donationStatusUpdate };
