import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { AuthProvider } from "@/components/auth/auth-context";
import { AppToastProvider } from "@/components/toast-provider";
import { themeInitializationScript } from "@/lib/theme";

const plusJakarta = Plus_Jakarta_Sans({
	variable: "--font-sans",
	subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
	variable: "--font-mono",
	subsets: ["latin"],
});

export const metadata: Metadata = {
	title: "WasteWise — AI Waste & Sustainability Assistant",
	description:
		"Ask WasteWise about recycling, disposal, repairing, or reusing everyday items with text, photo, or voice.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
	return (
		<html
			lang="en"
			className={`${plusJakarta.variable} ${jetbrainsMono.variable} h-full antialiased`}
			suppressHydrationWarning
		>
			<body className="min-h-full flex flex-col">
				<AppToastProvider>
					<AuthProvider>{children}</AuthProvider>
				</AppToastProvider>
				<Script id="theme-initialization" strategy="beforeInteractive">
					{themeInitializationScript}
				</Script>
			</body>
		</html>
	);
}
