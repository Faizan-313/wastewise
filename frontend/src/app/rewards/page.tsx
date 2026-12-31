import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { RoleGuard } from "@/components/auth/route-guard";
import { RewardsClient } from "@/components/rewards/rewards-client";

export const metadata: Metadata = {
	title: "Rewards | WasteWise",
	description: "Track verified sustainability activities and rewards.",
};

export default function RewardsPage() {
	return (
		<RoleGuard allowedRoles={["user"]}>
			<AppShell>
				<RewardsClient />
			</AppShell>
		</RoleGuard>
	);
}
