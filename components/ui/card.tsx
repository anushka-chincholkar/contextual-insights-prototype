import * as React from "react"
import { cn } from "@/lib/utils"

/*
 * Brief §6, Card: white, 1px border, radius-md, shadow-card, 16px padding.
 * Header row: title on the left, optional control on the right.
 * Use `hero` for the URL input card (radius-lg, 24px padding).
 */
function Card({
  className,
  hero = false,
  ...props
}: React.ComponentProps<"section"> & { hero?: boolean }) {
  return (
    <section
      data-slot="card"
      className={cn(
        "border border-border bg-surface shadow-card",
        hero ? "rounded-lg p-6" : "rounded-md p-4",
        className
      )}
      {...props}
    />
  )
}

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-header"
      className={cn("flex items-center justify-between gap-4", className)}
      {...props}
    />
  )
}

function CardTitle({
  className,
  as: Heading = "h2",
  ...props
}: React.ComponentProps<"h2"> & { as?: "h2" | "h3" }) {
  return (
    <Heading
      data-slot="card-title"
      className={cn("text-title-card text-primary", className)}
      {...props}
    />
  )
}

export { Card, CardHeader, CardTitle }
