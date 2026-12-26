import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { ProtectedRoute } from "@/components/auth/route-guard";
import { ProfileClient } from "@/components/profile/profile-client";

export const metadata: Metadata = {
	title: "Profile & Settings | WasteWise",
	description: "View your WasteWise account information and preferences.",
};

export default function ProfilePage() {
	return (
		<ProtectedRoute>
			<AppShell>
				<ProfileClient />
			</AppShell>
		</ProtectedRoute>
	);
}
