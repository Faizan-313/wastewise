import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import type { Request, RequestHandler } from "express";

import { redisClient } from "../config/redis.config.js";
import { HttpError } from "../lib/http-error.js";
import AudioAsset from "../models/audio-asset.model.js";
import Chat from "../models/chat.model.js";
import ProductSession from "../models/productSessions.model.js";
import { analyzeWaste } from "../services/ai.service.js";
import type { ProductContext } from "../types/product-context.types.js";
import { audioToText } from "../utils/audio-to-text.utils.js";
import { isValidAudio, isValidImage } from "../utils/upload-validation.utils.js";

const CHAT_TTL_SECONDS = 30 * 60;
const PUBLIC_CHAT_ID_PATTERN =
	/^public:[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

interface ConversationMessage {
	role: "user" | "assistant";
	content: string;
	audioAssetId?: mongoose.Types.ObjectId;
	audio?: {
		filename: string;
		mimeType: string;
		data: string;
	};
}

interface PublicConversationState {
	messages: ConversationMessage[];
	productContexts: ProductContext[];
}

interface ChatRequestContext {
	text: string;
	imageFile: Express.Multer.File | undefined;
	audioFile: Express.Multer.File | undefined;
	analysisInput: string;
}

const getAuthenticatedUserId = (req: Request): string | undefined => {
	const userId = req.user && typeof req.user.id === "string" ? req.user.id : undefined;
	return userId && mongoose.isValidObjectId(userId) ? userId : undefined;
};

const parseChatRequest = async (req: Request): Promise<ChatRequestContext> => {
	const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
	const files = Array.isArray(req.files) ? req.files : [];
	const imageFiles = files.filter((file) => file.mimetype.startsWith("image/"));
	const audioFiles = files.filter((file) => file.mimetype.startsWith("audio/"));

	if (imageFiles.length > 1 || audioFiles.length > 1 || files.length !== imageFiles.length + audioFiles.length) {
		throw new HttpError(400, "BAD_REQUEST", "Provide at most one image and one audio file");
	}

	for (const imageFile of imageFiles) {
		if (!isValidImage(imageFile)) {
			throw new HttpError(415, "INVALID_IMAGE", "The uploaded image file is invalid or unsupported");
		}
	}
	for (const audioFile of audioFiles) {
		if (!isValidAudio(audioFile)) {
			throw new HttpError(415, "INVALID_AUDIO", "The uploaded audio file is invalid or unsupported");
		}
	}

	const imageFile = imageFiles[0];
	const audioFile = audioFiles[0];
	const audioText = audioFile ? await audioToText(audioFile) : "";
	const analysisInput = [text, audioText].filter(Boolean).join("\n");

	if (!analysisInput && !imageFile) {
		throw new HttpError(400, "BAD_REQUEST", "Provide text, a valid image, or audio with a transcription");
	}

	return { text, imageFile, audioFile, analysisInput };
};

const toAiImageInput = (imageFile?: Express.Multer.File) =>
	imageFile
		? { mimeType: imageFile.mimetype, data: imageFile.buffer.toString("base64") }
		: null;

const toConversationContext = (messages: ConversationMessage[]) =>
	messages
		.slice(-20)
		.map(({ role, content }) => `${role === "user" ? "User" : "Assistant"}: ${content}`)
		.join("\n");

const savePublicConversation = async (chatId: string, state: PublicConversationState) => {
	await redisClient.setEx(`chat:${chatId}`, CHAT_TTL_SECONDS, JSON.stringify(state));
};

const getPublicConversation = async (chatId: string): Promise<PublicConversationState> => {
	const savedState = await redisClient.get(`chat:${chatId}`);
	if (!savedState) {
		throw new HttpError(404, "NOT_FOUND", "Chat not found or expired");
	}

	try {
		const state: unknown = JSON.parse(savedState);
		if (typeof state !== "object" || state === null) {
			throw new Error("Stored public chat has an invalid shape");
		}

		const rawMessages = "messages" in state && Array.isArray(state.messages) ? state.messages : [];
		if (!rawMessages.every((message) =>
			typeof message === "object" &&
			message !== null &&
			"role" in message &&
			(message.role === "user" || message.role === "assistant") &&
			"content" in message &&
			typeof message.content === "string"
		)) {
			throw new Error("Stored public chat messages have an invalid shape");
		}

		const isProductContext = (context: unknown): context is ProductContext =>
			typeof context === "object" &&
			context !== null &&
			"name" in context &&
			typeof context.name === "string" &&
			"category" in context &&
			typeof context.category === "string" &&
			"material" in context &&
			Array.isArray(context.material) &&
			"issues" in context &&
			Array.isArray(context.issues) &&
			"pendingQuestions" in context &&
			Array.isArray(context.pendingQuestions);
		let productContexts: ProductContext[] = [];

		if ("productContexts" in state && Array.isArray(state.productContexts)) {
			if (!state.productContexts.every(isProductContext)) {
				throw new Error("Stored public product contexts have an invalid shape");
			}
			productContexts = state.productContexts;
		} else if ("productContext" in state && isProductContext(state.productContext)) {
			productContexts = [state.productContext];
		}

		return { messages: rawMessages, productContexts };
	} catch (error) {
		console.error("Failed to read public chat state from Redis:", error);
		throw new HttpError(500, "INTERNAL_SERVER_ERROR", "Chat state could not be read");
	}
};

const validateChatAccess = (chatId: string, userId: string | undefined) => {
	if (PUBLIC_CHAT_ID_PATTERN.test(chatId)) {
		if (userId) {
			throw new HttpError(403, "FORBIDDEN", "Public and signed-in chats cannot be mixed");
		}
		return "public" as const;
	}

	if (mongoose.isValidObjectId(chatId)) {
		if (!userId) {
			throw new HttpError(403, "FORBIDDEN", "You must be signed in to access this chat");
		}
		return "private" as const;
	}

	throw new HttpError(400, "BAD_REQUEST", "Invalid chatId");
};

const persistAuthenticatedTurn = async (
	userId: string,
	conversationId: string | null,
	messages: ConversationMessage[],
	audioFile?: Express.Multer.File,
) => {
	let chat;
	let audioAsset;

	if (conversationId) {
		if (audioFile) {
			audioAsset = await AudioAsset.create({
				conversationId,
				filename: audioFile.originalname,
				mimeType: audioFile.mimetype,
				data: audioFile.buffer,
			});
			messages[0]!.audioAssetId = audioAsset._id;
		}

		try {
			chat = await Chat.findOneAndUpdate(
				{ _id: conversationId, userId },
				{ $push: { messages: { $each: messages } } },
                { returnDocument: 'after' },
			);
		} catch (error) {
			if (audioAsset) {
				await AudioAsset.deleteOne({ _id: audioAsset._id });
			}
			throw error;
		}
		if (!chat) {
			if (audioAsset) {
				await AudioAsset.deleteOne({ _id: audioAsset._id });
			}
			throw new HttpError(404, "NOT_FOUND", "Chat not found");
		}
		return chat;
	}

	chat = await Chat.create({ userId, messages });
	if (audioFile) {
		try {
			audioAsset = await AudioAsset.create({
				conversationId: chat._id,
				filename: audioFile.originalname,
				mimeType: audioFile.mimetype,
				data: audioFile.buffer,
			});
			const audioUpdate = await Chat.updateOne(
				{ _id: chat._id, userId },
				{ $set: { "messages.0.audioAssetId": audioAsset._id } },
			);
			if (audioUpdate.matchedCount !== 1) {
				throw new HttpError(404, "NOT_FOUND", "Chat not found");
			}
		} catch (error) {
			if (audioAsset) {
				await AudioAsset.deleteOne({ _id: audioAsset._id });
			}
			await Chat.deleteOne({ _id: chat._id, userId });
			throw error;
		}
	}
	return chat;
};

const persistProductContext = async (
	userId: string,
	conversationId: string,
	action: "create" | "update" | "none",
	productContext: ProductContext | null,
) => {
	if (action === "none" || !productContext) {
		return;
	}

	if (action === "create") {
		await ProductSession.create({ userId, conversationId, productContext });
		return;
	}

	const updatedSession = await ProductSession.findOneAndUpdate(
		{ userId, conversationId, status: "active" },
		{ $set: { productContext } },
		{ returnDocument: 'after', sort: { updatedAt: -1 } },
	);
	if (!updatedSession) {
		await ProductSession.create({ userId, conversationId, productContext });
	}
};

const handleRequestError = (error: unknown, next: Parameters<RequestHandler>[2], context: string) => {
	if (error instanceof HttpError) {
		return next(error);
	}
	console.error(`${context} failed:`, error);
	return next(new HttpError(500, "INTERNAL_SERVER_ERROR", "An error occurred while processing the chat request"));
};

//handle the first chat request
const analyzeItem: RequestHandler = async (req, res, next) => {
	try {
		const userId = getAuthenticatedUserId(req);
		const { analysisInput, imageFile, audioFile } = await parseChatRequest(req);
		const aiResponse = await analyzeWaste(analysisInput, toAiImageInput(imageFile), true);

		if (aiResponse.status === "error") {
			return next(new HttpError(502, "AI_SERVICE_ERROR", aiResponse.message));
		}

		const messages: ConversationMessage[] = [
			{ role: "user", content: analysisInput || "Analyze the item in the attached image." },
			{ role: "assistant", content: aiResponse.data.response.content },
		];

		let chatId: string;
		if (userId) {
			const chat = await persistAuthenticatedTurn(userId, null, messages, audioFile);
			chatId = chat._id.toString();
			await persistProductContext(userId, chatId, aiResponse.data.action, aiResponse.data.productContext);
		} else {
			chatId = `public:${randomUUID()}`;
			const state: PublicConversationState = {
				messages: audioFile
					? [
							{
								...messages[0]!,
								audio: {
									filename: audioFile.originalname,
									mimeType: audioFile.mimetype,
									data: audioFile.buffer.toString("base64"),
								},
							},
							messages[1]!,
						]
					: messages,
				productContexts:
					aiResponse.data.action === "create" && aiResponse.data.productContext
						? [aiResponse.data.productContext]
						: [],
			};
			await savePublicConversation(chatId, state);
		}

		return res.status(201).json({ chatId, analysis: aiResponse.data.response });
	} catch (error) {
		return handleRequestError(error, next, "Initial chat request");
	}
};

const chatController: RequestHandler = async (req, res, next) => {
	try {
		const chatId = req.params.chatId;
		if (typeof chatId !== "string" || chatId.length === 0) {
			throw new HttpError(400, "BAD_REQUEST", "Invalid chatId");
		}

		const userId = getAuthenticatedUserId(req);
		const scope = validateChatAccess(chatId, userId);
		const { analysisInput, imageFile, audioFile } = await parseChatRequest(req);
        
		let messages: ConversationMessage[];
		let productContexts: ProductContext[];
		let productContext: ProductContext | null;
		let conversationHistory: string;

		if (scope === "public") {
			const state = await getPublicConversation(chatId);
			messages = state.messages;
			productContexts = state.productContexts;
			productContext = productContexts.at(-1) ?? null;
			conversationHistory = toConversationContext(messages);
		} else {
			if (!userId) {
				throw new HttpError(403, "FORBIDDEN", "You must be signed in to access this chat");
			}
			const authenticatedUserId = new mongoose.Types.ObjectId(userId);
			const conversationObjectId = new mongoose.Types.ObjectId(chatId);
			const chat = await Chat.findOne({ _id: conversationObjectId, userId: authenticatedUserId }).lean();
			if (!chat) {
				throw new HttpError(404, "NOT_FOUND", "Chat not found");
			}
			messages = chat.messages.map(({ role, content }) => ({ role, content }));
			const latestProductSession = await ProductSession.findOne({
				userId: authenticatedUserId,
				conversationId: conversationObjectId,
				status: "active",
			})
				.sort({ updatedAt: -1 })
				.select("productContext")
				.lean();
			productContext = latestProductSession?.productContext ?? null;
			conversationHistory = toConversationContext(messages);
			productContexts = [];
		}

		const aiResponse = await analyzeWaste(
			analysisInput,
			toAiImageInput(imageFile),
			false,
			conversationHistory,
			productContext,
		);
		if (aiResponse.status === "error") {
			return next(new HttpError(502, "AI_SERVICE_ERROR", aiResponse.message));
		}

		const turnMessages: ConversationMessage[] = [
			{ role: "user", content: analysisInput || "Analyze the item in the attached image." },
			{ role: "assistant", content: aiResponse.data.response.content },
		];

		if (scope === "public") {
			const nextProductContexts = [...productContexts];
			if (aiResponse.data.action === "create" && aiResponse.data.productContext) {
				nextProductContexts.push(aiResponse.data.productContext);
			} else if (aiResponse.data.action === "update" && aiResponse.data.productContext) {
				if (nextProductContexts.length === 0) {
					nextProductContexts.push(aiResponse.data.productContext);
				} else {
					nextProductContexts[nextProductContexts.length - 1] = aiResponse.data.productContext;
				}
			}
			const state: PublicConversationState = {
				messages: [
					...messages,
					...(audioFile
						? [
								{
									...turnMessages[0]!,
									audio: {
										filename: audioFile.originalname,
										mimeType: audioFile.mimetype,
										data: audioFile.buffer.toString("base64"),
									},
								},
								turnMessages[1]!,
							]
						: turnMessages),
				],
				productContexts: nextProductContexts,
			};
			await savePublicConversation(chatId, state);
		} else {
			await persistAuthenticatedTurn(userId!, chatId, turnMessages, audioFile);
			await persistProductContext(userId!, chatId, aiResponse.data.action, aiResponse.data.productContext);
		}

		return res.status(200).json({ chatId, analysis: aiResponse.data.response });
	} catch (error) {
		return handleRequestError(error, next, "Follow-up chat request");
	}
};

export { analyzeItem, chatController };
