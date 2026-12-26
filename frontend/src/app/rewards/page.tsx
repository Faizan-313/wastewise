import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { ProtectedRoute } from "@/components/auth/route-guard";
import { RewardsClient } from "@/components/rewards/rewards-client";

export const metadata: Metadata = {
	title: "Rewards & Activity | WasteWise",
	description: "View your WasteWise reward points and verified activities.",
};

export default function RewardsPage() {
	return (
		<ProtectedRoute>
			<AppShell>
				<RewardsClient />
			</AppShell>
		</ProtectedRoute>
	);
}
