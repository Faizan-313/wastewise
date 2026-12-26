import mongoose, { type Types } from "mongoose";

interface ChatMessage {
	role: "user" | "assistant";
	content: string;
	audioAssetId?: Types.ObjectId;
}

interface ChatDocument {
	userId: Types.ObjectId;
	messages: ChatMessage[];
}

const chatSchema = new mongoose.Schema<ChatDocument>(
	{
		userId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "User",
			required: true,
			index: true,
		},
		messages: {
			type: [
				{
					role: {
						type: String,
						enum: ["user", "assistant"],
						required: true,
					},
					content: {
						type: String,
						required: true,
					},
					audioAssetId: {
						type: mongoose.Schema.Types.ObjectId,
						ref: "AudioAsset",
					},
				},
			],
			required: true,
			default: [],
		},
	},
	{ timestamps: true },
);

const Chat = mongoose.model<ChatDocument>("Chat", chatSchema);

export default Chat;
