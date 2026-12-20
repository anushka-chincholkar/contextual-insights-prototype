import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { Slot } from "radix-ui"
import { LoaderCircle } from "lucide-react"

/*
 * Brief §6, Buttons. Restyled from shadcn:
 * - primary: action fill, white 14px/600, 36px tall, radius-md, 16px side padding
 * - secondary: white fill, border-strong border, text-primary
 * - link: action text, no border, underline on hover (use on white surfaces only, Plan D1)
 * There is deliberately no disabled style: if an action can't run, the button isn't shown.
 */
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap transition-colors duration-[120ms] ease-standard select-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        primary:
          "h-9 rounded-md bg-action px-4 text-body font-semibold text-white hover:bg-action-hover",
        secondary:
          "h-9 rounded-md border border-border-strong bg-surface px-4 text-body font-medium text-primary hover:border-border-input hover:bg-sunken",
        // The invisible ::after strip makes the click target 32px tall without changing the layout (Brief §9).
        link: "relative h-auto rounded-sm p-0 text-body font-medium text-action underline-offset-4 after:absolute after:inset-x-0 after:-inset-y-2 after:content-[''] hover:underline",
      },
    },
    defaultVariants: {
      variant: "primary",
    },
  }
)

type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
    /** Leading icon; replaced by a spinner while loading. */
    icon?: React.ReactNode
    /** Spinner replaces the leading icon; the label stays and the width doesn't change. */
    loading?: boolean
  }

function Button({
  className,
  variant = "primary",
  asChild = false,
  icon,
  loading = false,
  children,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot.Root : "button"
  const leading = loading ? (
    <LoaderCircle className="animate-spin" aria-hidden="true" />
  ) : (
    icon
  )

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      aria-busy={loading || undefined}
      className={cn(buttonVariants({ variant, className }))}
      {...props}
    >
      {asChild ? (
        children
      ) : (
        <>
          {leading}
          {children}
        </>
      )}
    </Comp>
  )
}

export { Button, buttonVariants }
