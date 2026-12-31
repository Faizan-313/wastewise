"use client";

import { useState, type FormEvent } from "react";
import {
	AlertCircle,
	Check,
	CheckCircle2,
	MapPin,
	Plus,
	ShieldCheck,
	Trash2,
	UserPlus,
} from "lucide-react";
import {
	AuthPasswordField,
	AuthTextField,
} from "@/components/auth/auth-fields";
import { useAuth } from "@/components/auth/auth-context";
import { useAppToast } from "@/components/toast-provider";
import { Button } from "@/components/ui/button";
import {
	EMPLOYEE_DEPARTMENTS,
	getAuthErrorMessage,
	registerAdmin,
	registerEmployee,
	type EmployeeDepartment,
	type EmployeeLocation,
} from "@/lib/api/auth";
import {
	LOCATION_COUNTRIES,
	formatLocationLabel,
	getCitiesForState,
	getStatesForCountry,
} from "@/lib/constants/location";
import {
	getPasswordRules,
	validateEmail,
	validateName,
	validatePasswordStrength,
} from "@/lib/validation/auth";

const selectClass =
	"h-11 w-full rounded-xl border border-(--page-border) bg-(--page-surface) px-3.5 text-[15px] text-(--page-foreground) transition-colors outline-none focus-visible:border-(--page-accent) focus-visible:ring-2 focus-visible:ring-(--page-accent)/20 disabled:cursor-not-allowed disabled:opacity-60";

const DEFAULT_LOCATION: EmployeeLocation = {
	country: "india",
	state: "maharashtra",
	city: "mumbai",
};

function PasswordChecklist({ password }: { password: string }) {
	const rules = getPasswordRules(password);
	return (
		<ul
			aria-label="Password requirements"
			className="mt-2 grid gap-1.5 rounded-xl border border-(--page-border) bg-(--page-surface-subtle) p-3 text-xs sm:grid-cols-2"
		>
			{rules.map((rule) => (
				<li
					key={rule.id}
					className={`flex items-center gap-1.5 ${
						rule.met
							? "font-medium text-(--page-accent-text)"
							: "text-(--page-soft)"
					}`}
				>
					<span
						aria-hidden="true"
						className={`flex size-3.5 shrink-0 items-center justify-center rounded-full border ${
							rule.met
								? "border-(--page-accent) bg-(--page-accent) text-(--page-accent-foreground)"
								: "border-(--page-border) bg-transparent"
						}`}
					>
						{rule.met && <Check className="size-2.5" strokeWidth={3} />}
					</span>
					<span>{rule.label}</span>
				</li>
			))}
		</ul>
	);
}

export function TeamClient() {
	const toast = useAppToast();
	const { isAdmin, isHr } = useAuth();
	const showEmployeeReg = isAdmin || isHr;

	const [activeTab, setActiveTab] = useState<"employee" | "admin">("employee");

	// Employee form state
	const [empName, setEmpName] = useState("");
	const [empEmail, setEmpEmail] = useState("");
	const [empPassword, setEmpPassword] = useState("");
	const [empDepartment, setEmpDepartment] = useState<EmployeeDepartment>("donation");
	const [empDesignation, setEmpDesignation] = useState("");
	const [empLocations, setEmpLocations] = useState<EmployeeLocation[]>([
		{ ...DEFAULT_LOCATION },
	]);
	const [isRegisteringEmp, setIsRegisteringEmp] = useState(false);
	const [empError, setEmpError] = useState<string | null>(null);
	const [empSuccess, setEmpSuccess] = useState<string | null>(null);

	// Admin form state
	const [adminName, setAdminName] = useState("");
	const [adminEmail, setAdminEmail] = useState("");
	const [adminPassword, setAdminPassword] = useState("");
	const [isRegisteringAdmin, setIsRegisteringAdmin] = useState(false);
	const [adminError, setAdminError] = useState<string | null>(null);
	const [adminSuccess, setAdminSuccess] = useState<string | null>(null);

	function updateLocation(
		index: number,
		patch: Partial<EmployeeLocation>,
	) {
		setEmpLocations((prev) =>
			prev.map((loc, idx) => {
				if (idx !== index) return loc;
				const next = { ...loc, ...patch };
				if (patch.country !== undefined) {
					const states = getStatesForCountry(next.country);
					next.state = states[0] ?? "";
					const cities = getCitiesForState(next.country, next.state);
					next.city = cities[0] ?? "";
				} else if (patch.state !== undefined) {
					const cities = getCitiesForState(next.country, next.state);
					next.city = cities[0] ?? "";
				}
				return next;
			}),
		);
	}

	function addLocationRow() {
		setEmpLocations((prev) => [...prev, { ...DEFAULT_LOCATION }]);
	}

	function removeLocationRow(index: number) {
		setEmpLocations((prev) =>
			prev.length > 1 ? prev.filter((_, idx) => idx !== index) : prev,
		);
	}

	async function handleRegisterEmployee(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (isRegisteringEmp) return;

		setEmpError(null);
		setEmpSuccess(null);

		const nameErr = validateName(empName);
		const emailErr = validateEmail(empEmail);
		const passErr = validatePasswordStrength(empPassword);
		if (nameErr || emailErr || passErr) {
			setEmpError(nameErr || emailErr || passErr);
			return;
		}
		if (!empDesignation.trim()) {
			setEmpError("Designation is required.");
			return;
		}
		if (
			empLocations.length === 0 ||
			empLocations.some((l) => !l.country || !l.state || !l.city)
		) {
			setEmpError("Please assign at least one valid location.");
			return;
		}

		setIsRegisteringEmp(true);
		try {
			await registerEmployee({
				name: empName,
				email: empEmail,
				password: empPassword,
				department: empDepartment,
				designation: empDesignation,
				location: empLocations,
			});

			setEmpSuccess(
				`Employee account created for ${empName.trim()} (${formatLocationLabel(empDepartment)}).`,
			);
			toast.success(
				"Employee registered",
				`${empName.trim()} has been added to ${formatLocationLabel(empDepartment)}.`,
				"team-emp-ok",
			);

			setEmpName("");
			setEmpEmail("");
			setEmpPassword("");
			setEmpDesignation("");
			setEmpLocations([{ ...DEFAULT_LOCATION }]);
		} catch (error) {
			const message = getAuthErrorMessage(error, "register-employee");
			setEmpError(message);
			toast.error("Registration failed", message, "team-emp-err");
		} finally {
			setIsRegisteringEmp(false);
		}
	}

	async function handleRegisterAdmin(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (isRegisteringAdmin) return;

		setAdminError(null);
		setAdminSuccess(null);

		const nameErr = validateName(adminName);
		const emailErr = validateEmail(adminEmail);
		const passErr = validatePasswordStrength(adminPassword);
		if (nameErr || emailErr || passErr) {
			setAdminError(nameErr || emailErr || passErr);
			return;
		}

		setIsRegisteringAdmin(true);
		try {
			await registerAdmin({
				name: adminName,
				email: adminEmail,
				password: adminPassword,
			});

			setAdminSuccess(`Admin account created for ${adminName.trim()}.`);
			toast.success(
				"Admin registered",
				`${adminName.trim()} now has admin access.`,
				"team-admin-ok",
			);

			setAdminName("");
			setAdminEmail("");
			setAdminPassword("");
		} catch (error) {
			const message = getAuthErrorMessage(error, "register-admin");
			setAdminError(message);
			toast.error("Registration failed", message, "team-admin-err");
		} finally {
			setIsRegisteringAdmin(false);
		}
	}

	return (
		<div className="ww-container space-y-8 py-8 sm:py-10">
			<div className="flex flex-wrap items-end justify-between gap-4">
				<div className="space-y-1.5">
					<h1 className="text-3xl font-semibold tracking-tight text-(--page-foreground)">
						Team Management
					</h1>
					<p className="text-base text-(--page-soft)">
						{isAdmin
							? "Register WasteWise employees with assigned locations or create additional admin accounts."
							: "Register new WasteWise employees with assigned locations."}
					</p>
				</div>

				{isAdmin && (
					<div
						role="tablist"
						aria-label="Account registration type"
						className="inline-flex rounded-xl border border-(--page-border) bg-(--page-surface) p-1"
					>
						<button
							type="button"
							role="tab"
							aria-selected={activeTab === "employee"}
							onClick={() => setActiveTab("employee")}
							className={`cursor-pointer rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
								activeTab === "employee"
									? "bg-(--page-chip) text-(--page-accent-text)"
									: "text-(--page-muted) hover:text-(--page-foreground)"
							}`}
						>
							Register Employee
						</button>
						<button
							type="button"
							role="tab"
							aria-selected={activeTab === "admin"}
							onClick={() => setActiveTab("admin")}
							className={`cursor-pointer rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
								activeTab === "admin"
									? "bg-(--page-chip) text-(--page-accent-text)"
									: "text-(--page-muted) hover:text-(--page-foreground)"
							}`}
						>
							Register Admin
						</button>
					</div>
				)}
			</div>

			{activeTab === "employee" && showEmployeeReg && (
				<section className="max-w-3xl space-y-5 rounded-2xl border border-(--page-border) bg-(--page-surface) p-6 sm:p-7">
					<div className="flex items-center gap-2.5 border-b border-(--page-border) pb-4">
						<UserPlus
							aria-hidden="true"
							className="size-5 text-(--page-accent-text)"
						/>
						<h2 className="text-lg font-semibold text-(--page-foreground)">
							Register Employee
						</h2>
					</div>

					{empError && (
						<div
							role="alert"
							className="flex items-start gap-2.5 rounded-xl border border-(--page-danger-border) bg-(--page-danger-bg) p-3.5 text-sm text-(--page-danger-text)"
						>
							<AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
							<span>{empError}</span>
						</div>
					)}

					{empSuccess && (
						<div
							role="status"
							className="flex items-center gap-2 rounded-xl border border-(--page-accent)/30 bg-(--page-chip) p-3.5 text-sm font-medium text-(--page-accent-text)"
						>
							<CheckCircle2 aria-hidden="true" className="size-4.5 shrink-0" />
							<span>{empSuccess}</span>
						</div>
					)}

					<form onSubmit={handleRegisterEmployee} noValidate className="space-y-5">
						<div className="grid gap-4 sm:grid-cols-2">
							<AuthTextField
								id="emp-name"
								name="name"
								label="Full name"
								value={empName}
								onChange={setEmpName}
								placeholder="Priya Sharma"
								disabled={isRegisteringEmp}
							/>

							<AuthTextField
								id="emp-email"
								name="email"
								type="email"
								label="Work email"
								value={empEmail}
								onChange={setEmpEmail}
								placeholder="priya@wastewise.app"
								disabled={isRegisteringEmp}
							/>
						</div>

						<div className="grid gap-4 sm:grid-cols-2">
							<div className="space-y-2">
								<label
									htmlFor="emp-department"
									className="block text-[15px] font-medium text-(--page-foreground)"
								>
									Department <span className="text-destructive">*</span>
								</label>
								<select
									id="emp-department"
									value={empDepartment}
									onChange={(e) =>
										setEmpDepartment(e.target.value as EmployeeDepartment)
									}
									disabled={isRegisteringEmp}
									className={selectClass}
								>
									{EMPLOYEE_DEPARTMENTS.map((dept) => (
										<option key={dept} value={dept}>
											{formatLocationLabel(dept)}
										</option>
									))}
								</select>
							</div>

							<AuthTextField
								id="emp-designation"
								name="designation"
								label="Designation"
								value={empDesignation}
								onChange={setEmpDesignation}
								placeholder="Field Coordinator"
								disabled={isRegisteringEmp}
							/>
						</div>

						<AuthPasswordField
							id="emp-password"
							name="password"
							label="Temporary password"
							value={empPassword}
							onChange={setEmpPassword}
							placeholder="Create a strong password"
							autoComplete="new-password"
							disabled={isRegisteringEmp}
						>
							<PasswordChecklist password={empPassword} />
						</AuthPasswordField>

						<div className="space-y-3 border-t border-(--page-border) pt-4">
							<div className="flex flex-wrap items-center justify-between gap-2">
								<div className="flex items-center gap-2">
									<MapPin
										aria-hidden="true"
										className="size-4 text-(--page-accent-text)"
									/>
									<h3 className="text-[15px] font-semibold text-(--page-foreground)">
										Assigned Locations
									</h3>
								</div>
								<Button
									type="button"
									variant="outline"
									size="sm"
									disabled={isRegisteringEmp}
									onClick={addLocationRow}
									className="h-9 rounded-lg text-xs"
								>
									<Plus aria-hidden="true" className="size-3.5" />
									Add location
								</Button>
							</div>

							<div className="space-y-3">
								{empLocations.map((loc, index) => {
									const states = getStatesForCountry(loc.country);
									const cities = getCitiesForState(loc.country, loc.state);
									return (
										<div
											key={index}
											className="grid gap-3 rounded-xl border border-(--page-border) bg-(--page-bg) p-3.5 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end"
										>
											<div className="space-y-1">
												<label
													htmlFor={`emp-country-${index}`}
													className="text-xs font-medium text-(--page-soft)"
												>
													Country
												</label>
												<select
													id={`emp-country-${index}`}
													value={loc.country}
													onChange={(e) =>
														updateLocation(index, { country: e.target.value })
													}
													disabled={isRegisteringEmp}
													className={selectClass}
												>
													{LOCATION_COUNTRIES.map((c) => (
														<option key={c} value={c}>
															{formatLocationLabel(c)}
														</option>
													))}
												</select>
											</div>

											<div className="space-y-1">
												<label
													htmlFor={`emp-state-${index}`}
													className="text-xs font-medium text-(--page-soft)"
												>
													State / UT
												</label>
												<select
													id={`emp-state-${index}`}
													value={loc.state}
													onChange={(e) =>
														updateLocation(index, { state: e.target.value })
													}
													disabled={isRegisteringEmp}
													className={selectClass}
												>
													{states.map((s) => (
														<option key={s} value={s}>
															{formatLocationLabel(s)}
														</option>
													))}
												</select>
											</div>

											<div className="space-y-1">
												<label
													htmlFor={`emp-city-${index}`}
													className="text-xs font-medium text-(--page-soft)"
												>
													City
												</label>
												<select
													id={`emp-city-${index}`}
													value={loc.city}
													onChange={(e) =>
														updateLocation(index, { city: e.target.value })
													}
													disabled={isRegisteringEmp}
													className={selectClass}
												>
													{cities.map((c) => (
														<option key={c} value={c}>
															{formatLocationLabel(c)}
														</option>
													))}
												</select>
											</div>

											<Button
												type="button"
												variant="ghost"
												size="icon"
												aria-label={`Remove location ${index + 1}`}
												disabled={empLocations.length <= 1 || isRegisteringEmp}
												onClick={() => removeLocationRow(index)}
												className="h-11 w-11 text-(--page-faint) hover:bg-(--page-danger-bg) hover:text-(--page-danger-text)"
											>
												<Trash2 aria-hidden="true" className="size-4" />
											</Button>
										</div>
									);
								})}
							</div>
						</div>

						<Button
							type="submit"
							variant="accent"
							size="lg"
							loading={isRegisteringEmp}
							loadingText="Registering employee..."
							className="h-12 rounded-xl px-6 text-base font-semibold"
						>
							<UserPlus aria-hidden="true" className="size-4.5" />
							Register Employee
						</Button>
					</form>
				</section>
			)}

			{activeTab === "admin" && isAdmin && (
				<section className="max-w-xl space-y-5 rounded-2xl border border-(--page-border) bg-(--page-surface) p-6 sm:p-7">
					<div className="flex items-center gap-2.5 border-b border-(--page-border) pb-4">
						<ShieldCheck
							aria-hidden="true"
							className="size-5 text-(--page-accent-text)"
						/>
						<h2 className="text-lg font-semibold text-(--page-foreground)">
							Register Admin
						</h2>
					</div>

					{adminError && (
						<div
							role="alert"
							className="flex items-start gap-2.5 rounded-xl border border-(--page-danger-border) bg-(--page-danger-bg) p-3.5 text-sm text-(--page-danger-text)"
						>
							<AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
							<span>{adminError}</span>
						</div>
					)}

					{adminSuccess && (
						<div
							role="status"
							className="flex items-center gap-2 rounded-xl border border-(--page-accent)/30 bg-(--page-chip) p-3.5 text-sm font-medium text-(--page-accent-text)"
						>
							<CheckCircle2 aria-hidden="true" className="size-4.5 shrink-0" />
							<span>{adminSuccess}</span>
						</div>
					)}

					<form onSubmit={handleRegisterAdmin} noValidate className="space-y-4">
						<AuthTextField
							id="admin-name"
							name="name"
							label="Full name"
							value={adminName}
							onChange={setAdminName}
							placeholder="Admin Name"
							disabled={isRegisteringAdmin}
						/>

						<AuthTextField
							id="admin-email"
							name="email"
							type="email"
							label="Email address"
							value={adminEmail}
							onChange={setAdminEmail}
							placeholder="admin@wastewise.app"
							disabled={isRegisteringAdmin}
						/>

						<AuthPasswordField
							id="admin-password"
							name="password"
							label="Password"
							value={adminPassword}
							onChange={setAdminPassword}
							placeholder="Create a strong password"
							autoComplete="new-password"
							disabled={isRegisteringAdmin}
						>
							<PasswordChecklist password={adminPassword} />
						</AuthPasswordField>

						<Button
							type="submit"
							variant="accent"
							size="lg"
							loading={isRegisteringAdmin}
							loadingText="Registering admin..."
							className="mt-2 h-12 rounded-xl px-6 text-base font-semibold"
						>
							<ShieldCheck aria-hidden="true" className="size-4.5" />
							Register Admin
						</Button>
					</form>
				</section>
			)}
		</div>
	);
}
