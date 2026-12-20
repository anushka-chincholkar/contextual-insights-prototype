import * as React from "react"
import { ArrowUp } from "lucide-react"
import { cn } from "@/lib/utils"
import { SimulatedPill } from "@/components/chips/chips"

/* Brief §6, KPI tile: label (caption), value (kpi), sub-line (caption; success with an up arrow when positive). */
type KpiTileProps = {
  label: string
  value?: React.ReactNode
  sub?: React.ReactNode
  positive?: boolean
  simulated?: boolean
  loading?: boolean
  className?: string
}

export function KpiTile({ label, value, sub, positive, simulated, loading, className }: KpiTileProps) {
  return (
    <section className={cn("flex min-h-[104px] flex-col rounded-md border border-border bg-surface p-4 shadow-card", className)}>
      <h3 className="flex items-center gap-2 text-caption text-secondary">
        {label}
        {simulated && <SimulatedPill />}
      </h3>
      {loading ? (
        <span aria-hidden="true" className="mt-2 h-8 w-24 animate-pulse rounded-sm bg-nav-active" />
      ) : (
        <p className="mt-1 text-kpi text-primary tabular-nums">{value}</p>
      )}
      {sub && !loading && (
        <p className={cn("mt-1 flex items-center gap-1 text-caption", positive ? "text-success" : "text-muted")}>
          {positive && <ArrowUp aria-hidden="true" className="size-3" />}
          {sub}
        </p>
      )}
    </section>
  )
}
