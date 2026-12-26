import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { GuestOnlyRoute } from "@/components/auth/route-guard";
import { SignInForm } from "@/components/auth/signin-form";

export const metadata: Metadata = {
	title: "Sign in | WasteWise",
	description:
		"Sign in to your WasteWise account to continue tracking and reducing your everyday waste footprint.",
};

export default function SigninPage() {
	return (
		<GuestOnlyRoute>
			<AuthShell
				mode="signin"
				badge="Welcome back"
				heading="Sign in to your workspace."
				subheading="Continue handling items and managing your routine."
			>
				<SignInForm />
			</AuthShell>
		</GuestOnlyRoute>
	);
}
