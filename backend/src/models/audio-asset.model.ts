import mongoose, { type Document, type Types } from "mongoose";

interface AudioAssetDocument extends Document {
	conversationId: Types.ObjectId;
	filename: string;
	mimeType: string;
	data: Buffer;
}

const audioAssetSchema = new mongoose.Schema<AudioAssetDocument>(
	{
		conversationId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "Chat",
			required: true,
			index: true,
		},
		filename: { type: String, required: true },
		mimeType: { type: String, required: true },
		data: { type: Buffer, required: true },
	},
	{ timestamps: true },
);

const AudioAsset = mongoose.model<AudioAssetDocument>("AudioAsset", audioAssetSchema);

export default AudioAsset;
