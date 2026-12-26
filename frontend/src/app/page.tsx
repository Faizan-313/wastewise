import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Camera, Recycle, ShieldAlert, Sprout } from "lucide-react";
import { Footer } from "@/components/footer";
import { SiteHeader } from "@/components/site-header";
import { buttonVariants } from "@/components/ui/button";

const essentials = [
	{
		title: "Text, photo, or voice",
		description: "Share any everyday item the way that works best for you.",
		icon: Camera,
	},
	{
		title: "Actionable guidance",
		description: "Clear steps to recycle, repair, reuse, or safely dispose.",
		icon: Recycle,
	},
	{
		title: "Safety warnings",
		description: "Precautions for batteries, electronics, and hazardous waste.",
		icon: ShieldAlert,
	},
];

export default function Home() {
	return (
		<div className="flex min-h-screen flex-col overflow-x-clip bg-(--page-bg) text-(--page-foreground)">
			<SiteHeader currentPage="home" />

			<main className="flex flex-1 flex-col">
				{/* Hero with primary image */}
				<section className="relative flex flex-1 items-center overflow-hidden">
					<div
						aria-hidden="true"
						className="pointer-events-none absolute inset-x-0 -top-40 h-[480px] bg-[radial-gradient(ellipse_at_top_left,var(--page-hero-glow),transparent_62%)]"
					/>
					<div className="ww-container relative grid w-full items-center gap-10 py-10 sm:py-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14 lg:py-16 xl:gap-20">
						<div className="ww-hero-in space-y-6">
							<span className="inline-flex items-center gap-2 rounded-full border border-(--page-border) bg-(--page-surface) px-4 py-1.5 text-sm font-medium text-(--page-muted)">
								<Sprout
									aria-hidden="true"
									className="size-4 text-(--page-accent-text)"
								/>
								AI Sustainability Assistant
							</span>

							<h1 className="max-w-2xl text-[2.35rem] leading-[1.06] font-semibold tracking-[-0.03em] text-(--page-foreground) sm:text-5xl lg:text-[3.75rem] xl:text-[4.4rem]">
								Make smarter choices{" "}
								<span className="text-(--page-accent-text)">
									for a cleaner planet.
								</span>
							</h1>

							<p className="max-w-lg text-base leading-7 text-(--page-soft) sm:text-lg sm:leading-8">
								Identify everyday items with text, photo, or voice and get safe
								recycling, repair, reuse, or disposal steps.
							</p>

							<div className="flex flex-wrap items-center gap-3.5 pt-1">
								<Link
									href="/handle-item"
									className={buttonVariants({
										variant: "accent",
										size: "lg",
										className: "h-13 rounded-xl px-7 text-base font-semibold",
									})}
								>
									Start Chatting
									<ArrowRight aria-hidden="true" className="size-5" />
								</Link>
								<Link
									href="/auth/signin"
									className={buttonVariants({
										variant: "outline",
										size: "lg",
										className: "h-13 rounded-xl px-6 text-base font-medium",
									})}
								>
									Sign in
								</Link>
							</div>
						</div>

						<div className="ww-hero-in-delay-1 relative aspect-[16/11] w-full overflow-hidden rounded-3xl border border-(--page-border) shadow-(--page-card-shadow) lg:aspect-[5/4]">
							<Image
								src="/images/wastewise-landscape.jpg"
								alt="Misty evergreen hills representing WasteWise sustainability guidance"
								fill
								priority
								sizes="(max-width: 1024px) 100vw, 48vw"
								className="object-cover object-center"
							/>
							<div
								aria-hidden="true"
								className="absolute inset-0 bg-gradient-to-t from-[#0b1f13]/45 via-transparent to-transparent"
							/>
						</div>
					</div>
				</section>

				{/* Minimal 3-point essentials strip */}
				<section
					aria-label="Key capabilities"
					className="w-full border-t border-(--page-border) bg-(--page-surface)"
				>
					<div className="ww-container grid gap-7 py-9 sm:py-11 md:grid-cols-3 md:gap-10">
						{essentials.map(({ title, description, icon: Icon }) => (
							<div key={title} className="flex items-start gap-4">
								<span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-(--page-chip) text-(--page-accent-text)">
									<Icon aria-hidden="true" className="size-5" />
								</span>
								<div className="space-y-1">
									<h2 className="text-base font-semibold text-(--page-foreground)">
										{title}
									</h2>
									<p className="text-[15px] leading-6 text-(--page-soft)">
										{description}
									</p>
								</div>
							</div>
						))}
					</div>
				</section>
			</main>

			<Footer />
		</div>
	);
}
