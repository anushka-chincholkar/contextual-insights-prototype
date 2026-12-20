import * as React from "react"
import { cn } from "@/lib/utils"

/* A chip that does something ("Home & DIY site", "A random labelled page"): at least 28px tall (Brief §9). */
export function ChipButton({ className, ...props }: React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex h-7 items-center rounded-sm border border-border-strong bg-sunken px-2.5 text-body-sm text-primary transition-colors hover:border-border-input hover:bg-surface",
        className
      )}
      {...props}
    />
  )
}
