import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { ProtectedRoute } from "@/components/auth/route-guard";
import { DonationsClient } from "@/components/donations/donations-client";

export const metadata: Metadata = {
	title: "Donations | WasteWise",
	description: "Donate usable items and browse community donations.",
};

export default function DonationsPage() {
	return (
		<ProtectedRoute>
			<AppShell>
				<DonationsClient />
			</AppShell>
		</ProtectedRoute>
	);
}
