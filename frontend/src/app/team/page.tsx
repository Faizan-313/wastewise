import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { HrOrAdminGuard } from "@/components/auth/route-guard";
import { TeamClient } from "@/components/team/team-client";

export const metadata: Metadata = {
	title: "Team Management | WasteWise",
	description:
		"Register WasteWise employees and manage privileged admin accounts.",
};

export default function TeamPage() {
	return (
		<HrOrAdminGuard>
			<AppShell>
				<TeamClient />
			</AppShell>
		</HrOrAdminGuard>
	);
}
