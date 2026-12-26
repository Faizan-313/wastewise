import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import { Loader2 } from "lucide-react";

const buttonVariants = cva(
	"group/button inline-flex shrink-0 cursor-pointer items-center justify-center rounded-xl border border-transparent bg-clip-padding text-[15px] font-medium whitespace-nowrap transition-all duration-150 outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40 active:not-aria-[haspopup]:scale-[0.985] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-55 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
	{
		variants: {
			variant: {
				default:
					"bg-primary text-primary-foreground hover:bg-primary/90 active:brightness-95",
				accent:
					"bg-(--page-accent) text-(--page-accent-foreground) hover:bg-(--page-accent-hover) active:brightness-95 focus-visible:border-(--page-accent) focus-visible:ring-(--page-accent)/30",
				outline:
					"border-(--page-border) bg-(--page-surface) text-(--page-foreground) hover:border-(--page-border-strong) hover:bg-(--page-chip) hover:text-(--page-foreground)",
				secondary:
					"bg-secondary text-secondary-foreground hover:bg-(--page-chip)",
				ghost:
					"text-(--page-muted) hover:bg-(--page-chip) hover:text-(--page-foreground)",
				destructive:
					"bg-(--page-danger-bg) text-(--page-danger-text) border-(--page-danger-border) hover:brightness-95",
				link: "text-(--page-accent-text) underline-offset-4 hover:underline",
			},
			size: {
				default: "h-10 gap-2 px-4 text-[15px]",
				xs: "h-7 gap-1 rounded-lg px-2.5 text-xs [&_svg:not([class*='size-'])]:size-3.5",
				sm: "h-9 gap-1.5 rounded-lg px-3.5 text-sm [&_svg:not([class*='size-'])]:size-4",
				lg: "h-12 gap-2.5 rounded-xl px-6 text-base font-semibold [&_svg:not([class*='size-'])]:size-[18px]",
				icon: "size-10",
				"icon-xs": "size-7 rounded-lg [&_svg:not([class*='size-'])]:size-3.5",
				"icon-sm": "size-8.5 rounded-lg",
				"icon-lg": "size-11 rounded-xl",
			},
		},
		defaultVariants: {
			variant: "default",
			size: "default",
		},
	},
);

export interface ButtonProps
	extends ButtonPrimitive.Props,
		VariantProps<typeof buttonVariants> {
	loading?: boolean;
	loadingText?: string;
}

function Button({
	className,
	variant = "default",
	size = "default",
	loading = false,
	loadingText,
	disabled,
	children,
	...props
}: ButtonProps) {
	return (
		<ButtonPrimitive
			data-slot="button"
			disabled={Boolean(disabled || loading)}
			aria-busy={loading || undefined}
			className={cn(buttonVariants({ variant, size, className }))}
			{...props}
		>
			{loading ? (
				<>
					<Loader2 aria-hidden="true" className="size-4 animate-spin" />
					<span>{loadingText ?? children}</span>
				</>
			) : (
				children
			)}
		</ButtonPrimitive>
	);
}

export { Button, buttonVariants };
