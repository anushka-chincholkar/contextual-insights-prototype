import * as React from "react"
import { cn } from "@/lib/utils"

/* Brief §6, Notice banner: full width, radius-md, 12px padding, a small label pill, then body-sm text. */
type Variant = "info" | "success" | "warning" | "error"

const STYLES: Record<Variant, { box: string; pill: string; label: string }> = {
  info: { box: "bg-action-tint", pill: "bg-surface text-action-hover", label: "Note" },
  success: { box: "bg-success-tint", pill: "bg-surface text-success", label: "Done" },
  warning: { box: "bg-warning-tint", pill: "bg-surface text-warning", label: "Heads up" },
  error: { box: "bg-danger-tint", pill: "bg-surface text-danger", label: "Problem" },
}

export function NoticeBanner({
  variant = "info",
  label,
  children,
  className,
}: {
  variant?: Variant
  label?: string
  children: React.ReactNode
  className?: string
}) {
  const s = STYLES[variant]
  return (
    <div role="status" className={cn("flex items-center gap-3 rounded-md p-3", s.box, className)}>
      <span className={cn("shrink-0 rounded-sm px-2 py-0.5 text-caption", s.pill)}>{label ?? s.label}</span>
      <p className="text-body-sm text-secondary">{children}</p>
    </div>
  )
}
