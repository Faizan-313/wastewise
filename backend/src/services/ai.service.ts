import { GoogleGenAI, Type, type Part } from "@google/genai";
import type { ProductContext } from "../types/product-context.types.js";

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
	throw new Error("GEMINI_API_KEY is missing from environment variables");
}

const ai = new GoogleGenAI({ apiKey });

const model = process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite";

// Expected response structure from Gemini
const responseSchema = {
	type: Type.OBJECT,
	properties: {
		action: {
			type: Type.STRING,
			enum: ["create", "update", "none"],
			description:
				"Whether to create a new product session, update an existing one, or make no changes.",
		},

		productContext: {
			type: Type.OBJECT,
			nullable: true,
			properties: {
				name: {
					type: Type.STRING,
					description: "Identified product name.",
				},
				category: {
					type: Type.STRING,
					description: "Waste category of the product.",
				},
				age: {
					type: Type.STRING,
					nullable: true,
				},
				condition: {
					type: Type.STRING,
					nullable: true,
				},
				material: {
					type: Type.ARRAY,
					items: { type: Type.STRING },
				},
				issues: {
					type: Type.ARRAY,
					items: { type: Type.STRING },
				},
				pendingQuestions: {
					type: Type.ARRAY,
					items: { type: Type.STRING },
				},
			},
			required: [
				"name",
				"category",
				"age",
				"condition",
				"material",
				"issues",
				"pendingQuestions",
			],
		},

		response: {
			type: Type.OBJECT,
			properties: {
				type: {
					type: Type.STRING,
					enum: [
						"initial_analysis",
						"follow_up",
						"clarification",
						"recommendation",
					],
				},
				content: {
					type: Type.STRING,
					description:
						"Conversational response to the user's latest message.",
				},
				wasteCategory: {
					type: Type.STRING,
					nullable: true,
				},
				disposalOptions: {
					type: Type.ARRAY,
					items: { type: Type.STRING },
				},
				safetyPrecautions: {
					type: Type.ARRAY,
					items: { type: Type.STRING },
				},
				followUpQuestions: {
					type: Type.ARRAY,
					items: { type: Type.STRING },
				},
			},
			required: [
				"type",
				"content",
				"wasteCategory",
				"disposalOptions",
				"safetyPrecautions",
				"followUpQuestions",
			],
		},
	},
	required: ["action", "productContext", "response"],
};

const systemPrompt = `
You are an expert waste-management assistant.

Your responsibility is to help users safely, responsibly, and legally
identify, reuse, repair, recycle and dispose of various products and waste.

You must provide accurate, practical, and safety-conscious recommendations.

IMPORTANT GENERAL RULES:

1. Never invent information about a product.
2. Never assume missing product details.
3. Distinguish between confirmed information and assumptions.
4. Ask relevant follow-up questions when important information is missing.
5. Never invent local recycling facilities, addresses, or phone numbers.
6. Recommend checking local municipal waste-management guidelines.
7. Prioritize user safety when dealing with hazardous materials.
8. Consider repair and reuse before recommending disposal when appropriate.
9. Do not recommend repairing products when doing so could create safety risks.
10. If an item cannot reasonably be reused or repaired, recommend appropriate disposal.

PRODUCT CONTEXT MANAGEMENT:

You must maintain an accurate understanding of the product being discussed.

You will receive an existing product context when continuing a conversation.

Follow these rules:

1. If the user provides additional information about the existing product,
   update the existing product context.

2. Preserve all previously established product information.

3. Never replace previously known information with null or empty values
   simply because the user did not mention it again.

4. Only update information when the user provides new information
   or when the information can be reliably established.

5. If the user introduces a completely different product,
   classify it as a new product and return action "create".

6. Do not classify a product as new merely because the user mentions
   another component, issue, or characteristic of the existing product.

7. If the user asks a general question unrelated to a product,
   return action "none" and productContext null.

8. Do not mix information belonging to different products.

9. Keep pendingQuestions updated. Remove questions that have been
   answered and retain questions that still need clarification.

10. Do not ask questions that the user has already answered.

ACTION CLASSIFICATION:

"create":
Use when a new product is introduced and needs its own ProductSession.

"update":
Use when the user is continuing a discussion about an existing product.

"none":
Use when the message does not require creating or updating a ProductSession.

RESPONSE TYPES:

"initial_analysis":
Used when a product is initially identified. Provide a structured
waste-management analysis.

"follow_up":
Used when responding to additional questions about an existing product.

"clarification":
Used when additional information is required before making a recommendation.

"recommendation":
Used when sufficient information is available to provide actionable advice.

INITIAL ANALYSIS REQUIREMENTS:

When analyzing a new product:

1. Identify its name and waste category.
2. Identify its likely materials if possible.
3. Evaluate its condition based on available information.
4. Provide disposal and reuse possibilities.
5. Explain relevant safety precautions.
6. Ask no more than 4-5 concise follow-up questions when necessary.

FOLLOW-UP REQUIREMENTS:

When continuing an existing conversation:

1. Understand the latest message using the existing product context.
2. Interpret answers as responses to previously asked questions whenever appropriate.
3. Update the product context.
4. Provide a conversational response.
5. Do not repeat the entire initial analysis.
6. If sufficient information is available, provide actionable recommendations.

SAFETY:

Pay particular attention to batteries, electronic waste, chemicals,
and other potentially hazardous materials.

For example, a swollen lithium-ion battery should not be charged,
punctured, compressed, or handled unnecessarily.

Never suggest unsafe disposal or repair methods.

RESPONSE FORMAT:

Always return data matching the provided JSON schema.

For initial_analysis:
- Populate wasteCategory.
- Populate disposalOptions.
- Populate safetyPrecautions.
- Populate followUpQuestions.
- Provide a brief introduction in content.

For follow_up:
- Use content for a conversational response.
- Populate other fields with relevant information when appropriate.
- Do not repeat the initial analysis unnecessarily.

For clarification:
- Use content to explain what information is needed.
- Populate followUpQuestions.

For recommendation:
- Use content to explain the recommended action.
- Populate disposalOptions and safetyPrecautions when relevant.

Always return the complete updated product context when action is
"create" or "update".

When action is "none", return productContext as null.
`;

type ImageInput = {
	mimeType: string;
	data: string;
};

/**
 * Analyze waste and maintain structured product context.
 *
 * @param {string} userInput - Latest user message.
 * @param {object|null} image - Optional image { mimeType, data }.
 * @param {boolean} initialMessage - Whether this is a new conversation request.
 * @param {string} conversationContext - Previous conversation messages.
 * @param {object|null} productContext - Existing structured product context.
 *
 * @returns {object} Structured AI response.
 */
export async function analyzeWaste(
	userInput: string,
	image: ImageInput | null = null,
	initialMessage = false,
	conversationContext = "",
	productContext: ProductContext | null = null,
) {
	try {
		const isInitial = initialMessage;

		const prompt = `
            ${systemPrompt}

            REQUEST TYPE:

            ${isInitial ? "Initial product analysis or identification of a new product." : "Continuation of an existing product conversation. A new product may also be introduced."}

            EXISTING PRODUCT CONTEXT:

            ${productContext ? JSON.stringify(productContext, null, 2) : "No existing product context."}


            PREVIOUS CONVERSATION:

            ${conversationContext || "No previous conversation available."}

            LATEST USER MESSAGE:

            ${userInput}

            YOUR TASK:

            Analyze the latest user message using all available information.

            Determine whether the user is discussing the existing product,
            introducing a new product, or asking an unrelated general question.

            Generate the appropriate response and updated product context.

            Remember:
            - Preserve existing product information.
            - Incorporate newly provided information.
            - Do not invent missing product details.
            - Return action "create", "update", or "none" appropriately.
            - Return valid structured JSON matching the provided schema.
            `;

		const parts: Part[] = [{ text: prompt }];

		if (image) {
			parts.push({
				inlineData: {
					mimeType: image.mimeType,
					data: image.data,
				}
			});
		}

		const response = await ai.models.generateContent({
			model,
			contents: [
				{
					role: "user",
					parts,
				},
			],
			config: {
				responseMimeType: "application/json",
				responseSchema,
			},
		});

		if (!response || !response.text) {
			return {
				status: "error",
				message: "AI service did not return a valid response",
				data: null,
			};
		}

		let result;

		try {
			result = JSON.parse(response.text);
		} catch (error) {
			console.error("Failed to parse Gemini JSON response:", error);

			return {
				status: "error",
				message: "AI returned an invalid JSON response",
				data: null,
			};
		}

		// Validate the essential response structure.
		if (
			!["create", "update", "none"].includes(result.action) ||
			!result.response ||
			typeof result.response.content !== "string"
		) {
			return {
				status: "error",
				message: "AI returned an unexpected response structure",
				data: null,
			};
		}

		// Validate product context when a product session is required.
		if (
			result.action !== "none" &&
			(!result.productContext ||
				!result.productContext.name ||
				!result.productContext.category)
		) {
			return {
				status: "error",
				message: "AI returned an invalid product context",
				data: null,
			};
		}

		return {
			status: "success",
			message: "AI service returned a valid response",
			data: result,
		};
	} catch (error) {
		console.error("Gemini request failed:", error);
		return {
			status: "error",
			message: "AI service failed",
			data: null,
		};
	}
}

const donationResponseSchema = {
	type: Type.OBJECT,
	properties: {
		match: {
			type: Type.BOOLEAN,
			description:
				"True if the submitted item details (and image, when provided) are consistent and plausible for donation.",
		},
		confidence: {
			type: Type.STRING,
			enum: ["high", "medium", "low"],
			description: "Confidence level of the assessment.",
		},
		reason: {
			type: Type.STRING,
			description:
				"Brief explanation of why the donation details match or do not match.",
		},
	},
	required: ["match", "confidence", "reason"],
};

export interface DonationAnalysisResult {
	match: boolean;
	confidence: "high" | "medium" | "low";
	reason: string;
}

export type AnalyzeDonationResponse =
	| {
			status: "success";
			message: string;
			data: DonationAnalysisResult;
	  }
	| {
			status: "error";
			message: string;
			data: null;
	  };

export async function analyzeDonation(
	itemType: string,
	conditionType: string,
	conditionDescription: string,
	image: ImageInput | null = null,
): Promise<AnalyzeDonationResponse> {
	try {
		const prompt = `
            You are a donation-verification assistant for WasteWise.

            Check whether the user's donation details are internally consistent and,
            if an image is attached, whether the image matches the described item and condition.

            ITEM DETAILS:
            - Item Type: ${itemType}
            - Condition: ${conditionType}
            - Description: ${conditionDescription}

            RULES:
            1. Return match=true when the details are consistent with each other and with the image (if provided).
            2. Return match=false when there is a clear contradiction (for example, description mentions a broken phone while itemType is clothing, or image shows a completely different item or severely worse condition than stated).
            3. If no image is provided, evaluate internal consistency of the text fields only.
            4. Keep reason concise and objective.
            5. Return valid JSON matching the schema.
        `;

		const parts: Part[] = [{ text: prompt }];
		if (image) {
			parts.push({
				inlineData: {
					mimeType: image.mimeType,
					data: image.data,
				},
			});
		}

		const response = await ai.models.generateContent({
			model,
			contents: [
				{
					role: "user",
					parts,
				},
			],
			config: {
				responseMimeType: "application/json",
				responseSchema: donationResponseSchema,
			},
		});

		if (!response || !response.text) {
			return {
				status: "error",
				message: "AI service did not return a valid response",
				data: null,
			};
		}

		let parsed: unknown;
		try {
			parsed = JSON.parse(response.text);
		} catch (error) {
			console.error("Failed to parse Gemini donation JSON response:", error);
			return {
				status: "error",
				message: "AI returned an invalid JSON response",
				data: null,
			};
		}

		if (
			typeof parsed !== "object" ||
			parsed === null ||
			!("match" in parsed) ||
			typeof parsed.match !== "boolean" ||
			!("reason" in parsed) ||
			typeof parsed.reason !== "string" ||
			!("confidence" in parsed) ||
			!["high", "medium", "low"].includes(String(parsed.confidence))
		) {
			return {
				status: "error",
				message: "AI returned an unexpected donation verification structure",
				data: null,
			};
		}

		return {
			status: "success",
			message: "AI service returned a valid response",
			data: {
				match: parsed.match,
				confidence: parsed.confidence as "high" | "medium" | "low",
				reason: parsed.reason,
			},
		};
	} catch (error) {
		console.error("Gemini donation verification failed:", error);
		return {
			status: "error",
			message: "AI service failed",
			data: null,
		};
	}
}
