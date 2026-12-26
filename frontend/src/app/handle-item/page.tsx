import type { Metadata } from "next";
import { ChatWorkspace } from "@/components/chat/chat-workspace";

export const metadata: Metadata = {
	title: "Chat | WasteWise",
	description:
		"Ask WasteWise about recycling, disposal, repairing, or reusing everyday items using text, photo, or voice.",
};

export default function HandleItemPage() {
	return <ChatWorkspace />;
}
