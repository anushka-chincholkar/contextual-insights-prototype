import { Check, LoaderCircle, TriangleAlert, X } from "lucide-react"
import { cn } from "@/lib/utils"

/*
 * Small status marks shared by progress rows and step lists. Each has a text alternative,
 * so status is never shown by colour alone (Brief §9).
 */
export type Status = "pending" | "running" | "done" | "quick" | "warning" | "failed"

const LABELS: Record<Status, string> = {
  pending: "Queued",
  running: "In progress",
  done: "Done",
  quick: "Quick label",
  warning: "Couldn't read",
  failed: "Couldn't classify",
}

export function StatusIcon({ status, className }: { status: Status; className?: string }) {
  const base = cn("inline-flex size-[18px] shrink-0 items-center justify-center rounded-full", className)
  const label = <span className="sr-only">{LABELS[status]}</span>
  switch (status) {
    case "pending":
      return <span className={cn(base, "border-[1.5px] border-border-input")}>{label}</span>
    case "running":
      return (
        <span className={base}>
          <LoaderCircle aria-hidden="true" className="size-[18px] animate-spin text-action" />
          {label}
        </span>
      )
    case "done":
      return (
        <span className={cn(base, "bg-success text-white")}>
          <Check aria-hidden="true" className="size-3" strokeWidth={3} />
          {label}
        </span>
      )
    case "quick":
      return <span className={cn(base, "bg-viz-control")}>{label}</span>
    case "warning":
      return (
        <span className={base}>
          <TriangleAlert aria-hidden="true" className="size-[18px] text-warning" />
          {label}
        </span>
      )
    case "failed":
      return (
        <span className={cn(base, "bg-danger text-white")}>
          <X aria-hidden="true" className="size-3" strokeWidth={3} />
          {label}
        </span>
      )
  }
}
