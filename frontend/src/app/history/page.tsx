import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { RoleGuard } from "@/components/auth/route-guard";
import { HistoryClient } from "@/components/history/history-client";

export const metadata: Metadata = {
	title: "Chat History | WasteWise",
	description: "Review and reopen your WasteWise item conversations.",
};

export default function HistoryPage() {
	return (
		<RoleGuard allowedRoles={["user"]}>
			<AppShell>
				<HistoryClient />
			</AppShell>
		</RoleGuard>
	);
}
