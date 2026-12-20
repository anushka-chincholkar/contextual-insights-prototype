import * as React from "react"
import { Tag } from "lucide-react"
import { cn } from "@/lib/utils"
import { confidence as fmtConfidence, intentLabel } from "@/lib/format"
import { splitTopic } from "@/data/categories"
import type { Intent, LabelType, Suitability } from "@/lib/types"

/*
 * Brief §6, Chips and badges. Every chip carries words, never colour alone (Brief §9).
 * Text on action-tint uses action-hover for contrast (Plan D1).
 */

const pill = "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-caption whitespace-nowrap"

export function TopicChip({ topic, className }: { topic: string; className?: string }) {
  const { parent, sub } = splitTopic(topic)
  return (
    <span
      className={cn(
        "inline-flex h-6 max-w-full items-center truncate rounded-sm border border-border bg-sunken px-2 text-body-sm text-primary",
        className
      )}
    >
      {sub ? `${parent} › ${sub}` : parent}
    </span>
  )
}

export function KeywordChip({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex h-6 items-center rounded-sm border border-border bg-surface px-2 text-body-sm text-primary">
      {children}
    </span>
  )
}

const INTENT_STYLE: Record<Intent, string> = {
  researching: "bg-sunken text-secondary",
  comparing: "bg-action-tint text-action-hover",
  ready_to_buy: "bg-success-tint text-success",
  unknown: "bg-sunken text-muted",
}

export function IntentChip({ intent }: { intent: Intent }) {
  return <span className={cn(pill, INTENT_STYLE[intent])}>{intentLabel(intent)}</span>
}

const SUITABILITY: Record<Suitability, { text: string; style: string; dot: string }> = {
  safe: { text: "Safe", style: "bg-success-tint text-success", dot: "bg-success" },
  sensitive: { text: "Sensitive", style: "bg-warning-tint text-warning", dot: "bg-warning" },
  restricted: { text: "Restricted", style: "bg-danger-tint text-danger", dot: "bg-danger" },
}

export function SuitabilityChip({ suitability }: { suitability: Suitability }) {
  const s = SUITABILITY[suitability]
  return (
    <span className={cn(pill, s.style)}>
      <span aria-hidden="true" className={cn("size-1.5 rounded-full", s.dot)} />
      {s.text}
    </span>
  )
}

export function LabelBadge({ type }: { type: LabelType }) {
  return type === "full" ? (
    <span className="inline-flex h-6 shrink-0 items-center rounded-sm bg-action px-2 text-caption text-white">Full label</span>
  ) : (
    <span className="inline-flex h-6 shrink-0 items-center rounded-sm border border-dashed border-border-strong px-2 text-caption text-secondary">
      Quick label
    </span>
  )
}

/** "0.86" with a 40px bar; below 0.7 the bar turns warning (Brief §6). */
export function ConfidenceMeter({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span aria-hidden="true" className="h-1 w-10 overflow-hidden rounded-full bg-nav-active">
        <span
          className={cn("block h-full rounded-full", value < 0.7 ? "bg-warning" : "bg-action")}
          style={{ width: `${Math.round(value * 100)}%` }}
        />
      </span>
      <span className="font-mono text-mono text-primary tabular-nums">{fmtConfidence(value)}</span>
    </span>
  )
}

export function DealPill({ name }: { name: string }) {
  return (
    <span className={cn(pill, "bg-success-tint text-success")}>
      <Tag aria-hidden="true" className="size-3" />
      {name}
    </span>
  )
}

export function SimulatedPill() {
  return <span className="inline-flex h-5 items-center rounded-full bg-sunken px-2 text-caption text-muted">Simulated</span>
}

export function ResultPill({ kind }: { kind: "hit" | "quick" }) {
  return kind === "hit" ? (
    <span className={cn(pill, "bg-success-tint text-success")}>Cache hit</span>
  ) : (
    <span className={cn(pill, "bg-warning-tint text-warning")}>Quick label</span>
  )
}

/** A non-interactive badge, styled so it can't be mistaken for a control (Plan D20). */
export function StaticBadge({ children }: { children: React.ReactNode }) {
  return <span className="inline-flex h-6 items-center rounded-sm bg-sunken px-2 text-caption text-secondary">{children}</span>
}
