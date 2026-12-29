import mongoose from "mongoose";

export const DONATION_ITEM_TYPES = [
	"clothing",
	"electronics",
	"furniture",
	"books",
	"toys",
	"building materials",
] as const;

export const DONATION_CONDITION_TYPES = [
	"excellent",
	"good",
	"bad",
	"very bad",
] as const;

export const DONATION_STATUSES = [
	"pending",
	"pickedUp",
	"processing",
	"accepted",
	"rejected",
	"return processing",
	"returned",
] as const;

export type DonationItemType = (typeof DONATION_ITEM_TYPES)[number];
export type DonationConditionType = (typeof DONATION_CONDITION_TYPES)[number];
export type DonationStatus = (typeof DONATION_STATUSES)[number];

const donationLocationSchema = new mongoose.Schema(
	{
		country: { type: String, required: true, trim: true, lowercase: true },
		state: { type: String, required: true, trim: true, lowercase: true },
		city: { type: String, required: true, trim: true, lowercase: true },
		zipCode: { type: String, required: true, trim: true, lowercase: true },
		area: { type: String, required: true, trim: true, lowercase: true },
		street: { type: String, required: true, trim: true, lowercase: true },
		houseNumber: { type: String, required: true, trim: true, lowercase: true },
		landmark: { type: String, required: true, trim: true, lowercase: true },
	},
	{ _id: false },
);

const donationItemSchema = new mongoose.Schema({
	itemType: {
		type: String,
		enum: DONATION_ITEM_TYPES,
		required: true,
		trim: true,
		lowercase: true,
	},
	conditionType: {
		type: String,
		enum: DONATION_CONDITION_TYPES,
		required: true,
		trim: true,
		lowercase: true,
	},
	conditionDescription: {
		type: String,
		required: true,
		trim: true,
	},
	quantity: {
		type: Number,
		required: true,
		min: 1,
	},
	location: {
		type: donationLocationSchema,
		required: true,
	},
	age: {
		type: Number,
		required: true,
		min: 0,
	},
	status: {
		type: String,
		enum: DONATION_STATUSES,
		required: true,
		default: "pending",
	},
	createdAt: {
		type: Date,
		required: true,
		default: Date.now,
	},
});

const donationSchema = new mongoose.Schema(
	{
		userId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "User",
			required: true,
			index: true,
		},
		donations: {
			type: [donationItemSchema],
			required: true,
			default: [],
		},
		points: {
			type: Number,
			required: true,
			default: 0,
			min: 0,
		},
	},
	{
		timestamps: true,
	},
);

const Donation = mongoose.model("Donation", donationSchema);
export default Donation;
