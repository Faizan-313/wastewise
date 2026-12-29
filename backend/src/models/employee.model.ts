import mongoose from "mongoose";

export const EMPLOYEE_DEPARTMENTS = [
	"waste management",
	"donation",
	"logistics",
	"customer support",
	"operations",
	"finance",
	"human resources",
	"it",
	"legal",
] as const;

export type EmployeeDepartment = (typeof EMPLOYEE_DEPARTMENTS)[number];

const employeeLocationSchema = new mongoose.Schema(
	{
		country: {
			type: String,
			required: true,
			trim: true,
			lowercase: true,
		},
		state: {
			type: String,
			required: true,
			trim: true,
			lowercase: true,
		},
		city: {
			type: String,
			required: true,
			trim: true,
			lowercase: true,
		},
	},
	{ _id: false },
);

const employeeSchema = new mongoose.Schema(
	{
		employeeId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "User",
			required: true,
			unique: true,
		},
		location: {
			type: [employeeLocationSchema],
			default: [],
		},
		department: {
			type: String,
			enum: EMPLOYEE_DEPARTMENTS,
			required: true,
			trim: true,
			lowercase: true,
		},
		designation: {
			type: String,
			required: true,
			trim: true,
			lowercase: true,
		},
		isActive: {
			type: Boolean,
			default: true,
			required: true,
		},
	},
	{
		timestamps: true,
	},
);

const Employee = mongoose.model("Employee", employeeSchema);
export default Employee;
