import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { ProtectedRoute } from "@/components/auth/route-guard";
import { DashboardClient } from "@/components/dashboard/dashboard-client";

export const metadata: Metadata = {
	title: "Dashboard | WasteWise",
	description: "Your role-specific WasteWise sustainability workspace.",
};

export default function DashboardPage() {
	return (
		<ProtectedRoute>
			<AppShell>
				<DashboardClient />
			</AppShell>
		</ProtectedRoute>
	);
}
