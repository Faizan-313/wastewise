import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { ProtectedRoute } from "@/components/auth/route-guard";
import { HistoryClient } from "@/components/history/history-client";

export const metadata: Metadata = {
	title: "Chat History | WasteWise",
	description: "Review and reopen your WasteWise item conversations.",
};

export default function HistoryPage() {
	return (
		<ProtectedRoute>
			<AppShell>
				<HistoryClient />
			</AppShell>
		</ProtectedRoute>
	);
}
