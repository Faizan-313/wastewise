export interface IUser {
    name: string;
    email: string;
    passwordHash: string;
    role: "admin" | "employee" | "user";
    refreshToken: string | null;
    createdAt?: Date;
    updatedAt?: Date;
}

export interface ConversationContext {
    originalItem: string;
    wasteCategory: string | null;

    collectedInformation: {
        condition?: string;
        age?: string;
        quantity?: string;
        location?: string;
    };

    previousQuestions: string[];
    pendingQuestions: string[];

    previousRecommendation: string | null;

    status: "processing" | "completed";
}
