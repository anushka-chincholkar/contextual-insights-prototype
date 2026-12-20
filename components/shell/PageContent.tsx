import * as React from "react"
import { cn } from "@/lib/utils"

/*
 * Brief §5, Content area: 32px top, 24px sides, capped at 1200px of content,
 * 12-column grid with 16px gaps between cards and 24px between sections.
 */
export function PageContent({ className, ...props }: React.ComponentProps<"main">) {
  return (
    <main
      id="main"
      className={cn("mx-auto w-full max-w-[1248px] px-6 pt-8 pb-10", className)}
      {...props}
    />
  )
}

/** The 12-column card grid. Children set their own span (col-span-12, lg:col-span-8 ...). */
export function CardGrid({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("grid grid-cols-12 gap-4", className)} {...props} />
}
