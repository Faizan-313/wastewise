import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { GuestOnlyRoute } from "@/components/auth/route-guard";
import { SignUpForm } from "@/components/auth/signup-form";

export const metadata: Metadata = {
	title: "Create account | WasteWise",
	description:
		"Create a free WasteWise account to understand what you throw away and build practical, lower-waste habits.",
};

export default function SignupPage() {
	return (
		<GuestOnlyRoute>
			<AuthShell
				mode="signup"
				badge="Get started"
				heading="Create your WasteWise account."
				subheading="Quick, practical guidance for everyday waste and reuse."
			>
				<SignUpForm />
			</AuthShell>
		</GuestOnlyRoute>
	);
}
