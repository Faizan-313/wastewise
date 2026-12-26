import Image from "next/image";
import Link from "next/link";
import { Leaf, Recycle, ShieldCheck, Sparkles } from "lucide-react";
import { SiteHeader } from "@/components/site-header";

interface AuthShellProps {
	mode: "signin" | "signup";
	badge: string;
	heading: string;
	subheading: string;
	children: React.ReactNode;
}

const highlights = [
	{ icon: Sparkles, text: "Text, photo, and voice waste analysis" },
	{ icon: Recycle, text: "Clear reuse, repair, and disposal steps" },
	{ icon: ShieldCheck, text: "Safety-first warnings for hazardous items" },
];

export function AuthShell({
	mode,
	badge,
	heading,
	subheading,
	children,
}: AuthShellProps) {
	return (
		<div className="flex min-h-screen flex-col bg-(--page-bg) text-(--page-foreground)">
			<SiteHeader currentPage={mode} />

			<main className="grid flex-1 lg:grid-cols-2">
				{/* Left Branded Editorial Panel */}
				<aside className="relative hidden overflow-hidden border-r border-(--page-border) lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
					<Image
						src="/images/wastewise-landscape.jpg"
						alt="Misty evergreen hills"
						fill
						priority
						sizes="50vw"
						className="object-cover object-center"
					/>
					<div
						aria-hidden="true"
						className="absolute inset-0 bg-gradient-to-t from-[#0d2416]/92 via-[#11301d]/72 to-[#143b24]/58"
					/>

					<div className="relative flex items-center gap-2.5 text-white">
						<span className="flex size-9 items-center justify-center rounded-xl bg-[#4ade80] text-[#0b1c11]">
							<Leaf aria-hidden="true" className="size-5" />
						</span>
						<span className="text-lg font-semibold tracking-tight">
							WasteWise
						</span>
					</div>

					<div className="relative max-w-lg space-y-6">
						<span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3.5 py-1 text-xs font-semibold tracking-wide text-[#bbf7d0] uppercase backdrop-blur-sm">
							{badge}
						</span>
						<h1 className="text-3xl leading-[1.12] font-semibold tracking-tight text-white xl:text-4xl">
							{heading}
						</h1>
						<p className="text-base leading-7 text-[#dcfce7]/90 xl:text-lg">
							{subheading}
						</p>

						<ul className="space-y-3 pt-2 text-[15px] text-white/95">
							{highlights.map(({ icon: Icon, text }) => (
								<li key={text} className="flex items-center gap-3">
									<span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/12 text-[#86efac] backdrop-blur-sm">
										<Icon aria-hidden="true" className="size-4" />
									</span>
									<span>{text}</span>
								</li>
							))}
						</ul>
					</div>

					<div className="relative flex items-center justify-between border-t border-white/15 pt-5 text-sm text-[#dcfce7]/80">
						<span>Make smarter choices for a cleaner planet.</span>
						<Link
							href="/handle-item"
							className="font-semibold text-[#86efac] hover:underline"
						>
							Try guest chat →
						</Link>
					</div>
				</aside>

				{/* Right Form Column */}
				<section className="flex items-center justify-center px-5 py-12 sm:px-10 lg:px-16 xl:px-24">
					<div className="w-full max-w-[460px] space-y-8">
						<div className="space-y-2 lg:text-left">
							<span className="inline-flex items-center gap-2 text-sm font-semibold tracking-[0.06em] text-(--page-accent-text) uppercase lg:hidden">
								<Leaf aria-hidden="true" className="size-4" />
								{badge}
							</span>
							<h2 className="text-3xl font-semibold tracking-tight text-(--page-foreground) sm:text-[2rem]">
								{mode === "signin" ? "Sign in to WasteWise" : "Create your account"}
							</h2>
							<p className="text-[15.5px] leading-6 text-(--page-soft)">
								{mode === "signin"
									? "Enter your email and password to access your sustainability workspace."
									: "Join WasteWise to analyze items and manage your conversation history."}
							</p>
						</div>

						{children}
					</div>
				</section>
			</main>
		</div>
	);
}
