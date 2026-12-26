import mongoose, { Schema, type Types } from "mongoose";
import type { ProductContext } from "../types/product-context.types.js";

interface ProductSessionDocument {
	userId: Types.ObjectId | null;
	conversationId: Types.ObjectId;
	productContext: ProductContext;
	status: "active" | "completed";
}

const productSessionSchema = new Schema<ProductSessionDocument>(
	{
		userId: { type: Schema.Types.ObjectId, ref: "User", default: null },
		conversationId: { type: Schema.Types.ObjectId, required: true, ref: "Chat" },
		productContext: {
			name: { type: String, required: true },
			category: { type: String, required: true },
			age: { type: String, default: null },
			condition: { type: String, default: null },
			material: { type: [String], default: [] },
			issues: { type: [String], default: [] },
			pendingQuestions: { type: [String], default: [] },
		},
		status: {
			type: String,
			enum: ["active", "completed"],
			default: "active",
		},
	},
	{ timestamps: true },
);

productSessionSchema.index({ conversationId: 1 });

const ProductSession = mongoose.model<ProductSessionDocument>("ProductSession", productSessionSchema);
export default ProductSession;
