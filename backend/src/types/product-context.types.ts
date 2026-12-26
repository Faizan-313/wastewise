export interface ProductContext {
	name: string;
	category: string;
	age: string | null;
	condition: string | null;
	material: string[];
	issues: string[];
	pendingQuestions: string[];
}
