"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
	ArrowRight,
	Award,
	ClipboardList,
	Clock,
	HeartHandshake,
	History,
	Info,
	MessageSquare,
	Settings,
	ShieldCheck,
	UserPlus,
	Users,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { getRoleLabel } from "@/lib/api/auth";
import { loadCachedDonations } from "@/lib/api/donation";
import { loadStoredConversations } from "@/lib/storage/conversations";

function StatCard({
	label,
	value,
	hint,
	icon: Icon,
}: {
	label: string;
	value: string;
	hint: string;
	icon: typeof Users;
}) {
	return (
		<div className="rounded-2xl border border-(--page-border) bg-(--page-surface) p-5 sm:p-6">
			<div className="flex items-center justify-between gap-3">
				<p className="text-sm font-medium text-(--page-soft)">{label}</p>
				<span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-(--page-chip) text-(--page-accent-text)">
					<Icon aria-hidden="true" className="size-4" />
				</span>
			</div>
			<p className="mt-3 text-3xl font-semibold tracking-tight text-(--page-foreground)">
				{value}
			</p>
			<p className="mt-1 text-xs text-(--page-faint)">{hint}</p>
		</div>
	);
}

function ActionCard({
	href,
	title,
	description,
	icon: Icon,
}: {
	href: string;
	title: string;
	description: string;
	icon: typeof Users;
}) {
	return (
		<Link
			href={href}
			className="group flex flex-col justify-between gap-4 rounded-2xl border border-(--page-border) bg-(--page-surface) p-5 transition-colors hover:border-(--page-accent)/45 hover:bg-(--page-chip)/35 sm:p-6"
		>
			<div className="space-y-3">
				<span className="flex size-10 items-center justify-center rounded-xl bg-(--page-chip) text-(--page-accent-text) transition-colors group-hover:bg-(--page-accent) group-hover:text-(--page-accent-foreground)">
					<Icon aria-hidden="true" className="size-5" />
				</span>
				<div>
					<h3 className="text-base font-semibold text-(--page-foreground)">
						{title}
					</h3>
					<p className="mt-1 text-sm leading-6 text-(--page-soft)">
						{description}
					</p>
				</div>
			</div>
			<span className="inline-flex items-center gap-1.5 text-sm font-semibold text-(--page-accent-text)">
				Open
				<ArrowRight
					aria-hidden="true"
					className="size-4 transition-transform group-hover:translate-x-0.5"
				/>
			</span>
		</Link>
	);
}

export function DashboardClient() {
	const { user, role, isHr } = useAuth();
	const userEmail = user?.email ?? null;
	const [chatCount, setChatCount] = useState(0);
	const [donationCount, setDonationCount] = useState(0);

	useEffect(() => {
		if (role !== "user" || !userEmail) return;
		const timer = window.setTimeout(() => {
			setChatCount(loadStoredConversations(userEmail).length);
			setDonationCount(loadCachedDonations(userEmail).length);
		}, 0);
		return () => window.clearTimeout(timer);
	}, [role, userEmail]);

	const roleLabel = getRoleLabel(role ?? "user", user?.department);

	if (role === "admin") {
		return (
			<div className="ww-container space-y-8 py-8 sm:py-10">
				<div className="flex flex-wrap items-end justify-between gap-4">
					<div className="space-y-1.5">
						<span className="inline-flex rounded-full border border-(--page-accent)/25 bg-(--page-chip) px-3 py-0.5 text-xs font-semibold text-(--page-accent-text)">
							{roleLabel} Workspace
						</span>
						<h1 className="text-3xl font-semibold tracking-tight text-(--page-foreground)">
							Welcome, {user?.name ?? "Admin"}
						</h1>
						<p className="text-base text-(--page-soft)">
							Oversee users, employees, and donation operations across WasteWise.
						</p>
					</div>
				</div>

				<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
					<StatCard
						label="Total Users"
						value="—"
						hint="Requires GET /api/users"
						icon={Users}
					/>
					<StatCard
						label="Total Employees"
						value="—"
						hint="Requires GET /api/employees"
						icon={ShieldCheck}
					/>
					<StatCard
						label="Total Donations"
						value="—"
						hint="Requires GET /api/donation"
						icon={HeartHandshake}
					/>
					<StatCard
						label="Pending Requests"
						value="—"
						hint="Requires GET /api/donation"
						icon={Clock}
					/>
				</div>

				<div className="flex items-start gap-2.5 rounded-xl border border-(--page-border) bg-(--page-surface) px-4 py-3 text-sm text-(--page-soft)">
					<Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-(--page-accent-text)" />
					<p>
						Live aggregate metrics and directory lists are not displayed as mock numbers.
						They will populate automatically once backend list endpoints are added.
					</p>
				</div>

				<section className="space-y-4">
					<h2 className="text-lg font-semibold text-(--page-foreground)">
						Administrative Actions
					</h2>
					<div className="grid gap-4 md:grid-cols-3">
						<ActionCard
							href="/donations"
							title="Donation Management"
							description="Update donation item statuses and review allowed workflow transitions across all cities."
							icon={HeartHandshake}
						/>
						<ActionCard
							href="/team"
							title="Employee & Admin Registration"
							description="Create new employee accounts with assigned locations or provision additional admins."
							icon={UserPlus}
						/>
						<ActionCard
							href="/profile"
							title="Profile & Settings"
							description="Review your account details, switch theme, or sign out securely."
							icon={Settings}
						/>
					</div>
				</section>
			</div>
		);
	}

	if (role === "employee") {
		return (
			<div className="ww-container space-y-8 py-8 sm:py-10">
				<div className="space-y-1.5">
					<span className="inline-flex rounded-full border border-(--page-accent)/25 bg-(--page-chip) px-3 py-0.5 text-xs font-semibold text-(--page-accent-text)">
						{roleLabel} Workspace
					</span>
					<h1 className="text-3xl font-semibold tracking-tight text-(--page-foreground)">
						Welcome, {user?.name ?? "Employee"}
					</h1>
					<p className="text-base text-(--page-soft)">
						Access donation status management and your permitted operational tools.
					</p>
				</div>

				<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
					<StatCard
						label="Assigned Donations"
						value="—"
						hint="Requires GET /api/donation"
						icon={ClipboardList}
					/>
					<StatCard
						label="Pending Donations"
						value="—"
						hint="Requires GET /api/donation"
						icon={Clock}
					/>
					<StatCard
						label="Awaiting Action"
						value="—"
						hint="Requires GET /api/donation"
						icon={HeartHandshake}
					/>
					<StatCard
						label="Recently Updated"
						value="—"
						hint="Requires GET /api/donation"
						icon={ShieldCheck}
					/>
				</div>

				<div className="flex items-start gap-2.5 rounded-xl border border-(--page-border) bg-(--page-surface) px-4 py-3 text-sm text-(--page-soft)">
					<Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-(--page-accent-text)" />
					<p>
						No mock counts are shown here. Server-side donation summary endpoints (
						<code className="rounded bg-(--page-surface-subtle) px-1 py-0.5 font-mono text-xs">
							GET /api/donation
						</code>
						) are not yet available; status updates work directly via Donation Management.
					</p>
				</div>

				<section className="space-y-4">
					<h2 className="text-lg font-semibold text-(--page-foreground)">
						Permitted Actions
					</h2>
					<div className="grid gap-4 md:grid-cols-3">
						<ActionCard
							href="/donations"
							title="Donation Management"
							description="Update donation statuses for items in your assigned working locations."
							icon={HeartHandshake}
						/>
						{isHr && (
							<ActionCard
								href="/team"
								title="Register Employee"
								description="Onboard new WasteWise employees with department, designation, and assigned locations."
								icon={UserPlus}
							/>
						)}
						<ActionCard
							href="/profile"
							title="Profile & Settings"
							description="View your account details, change appearance, or sign out."
							icon={Settings}
						/>
					</div>
				</section>
			</div>
		);
	}

	return (
		<div className="ww-container space-y-8 py-8 sm:py-10">
			<div className="space-y-1.5">
				<h1 className="text-3xl font-semibold tracking-tight text-(--page-foreground)">
					Welcome, {user?.name ?? "there"}
				</h1>
				<p className="text-base text-(--page-soft)">
					Quick access to AI waste guidance, donations, history, and rewards.
				</p>
			</div>

			<div className="grid gap-4 sm:grid-cols-3">
				<StatCard
					label="Saved Conversations"
					value={String(chatCount)}
					hint="Cached in this browser"
					icon={History}
				/>
				<StatCard
					label="Submitted Donations"
					value={String(donationCount)}
					hint="Cached in this browser"
					icon={HeartHandshake}
				/>
				<StatCard
					label="Reward Points"
					value="—"
					hint="Backend rewards API pending"
					icon={Award}
				/>
			</div>

			<section className="space-y-4">
				<h2 className="text-lg font-semibold text-(--page-foreground)">
					Quick Actions
				</h2>
				<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
					<ActionCard
						href="/handle-item"
						title="AI Waste Chat"
						description="Ask how to recycle, repair, reuse, or safely dispose of any item."
						icon={MessageSquare}
					/>
					<ActionCard
						href="/donations"
						title="Donate an Item"
						description="Submit usable items for pickup with AI condition verification."
						icon={HeartHandshake}
					/>
					<ActionCard
						href="/history"
						title="Chat History"
						description="Reopen and continue your previous item conversations."
						icon={History}
					/>
					<ActionCard
						href="/rewards"
						title="Rewards"
						description="View your sustainability reward status."
						icon={Award}
					/>
				</div>
			</section>
		</div>
	);
}
