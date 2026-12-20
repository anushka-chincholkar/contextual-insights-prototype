"use client"

import * as React from "react"
import { ArrowUp } from "lucide-react"
import { motion, useReducedMotion } from "motion/react"
import { Card, CardHeader, CardTitle } from "@/components/ui/card"
import { LabelBadge, ResultPill, SimulatedPill } from "@/components/chips/chips"
import { topicLeaf } from "@/data/categories"
import { matchDeal } from "@/lib/deals"
import { confidence, duration, gbp, intentLabel, pct } from "@/lib/format"
import { priceForImpression } from "@/lib/price"
import { cn } from "@/lib/utils"
import type { Label, TraceResult } from "@/lib/types"

/* Screen 3 side column (Brief §6 and §7): time budget, price, label upgrade and recent requests. */

export const CONTEXT_BUDGET_MS = 100
const TRACK_MS = 110

export function BudgetCard({ contextMs }: { contextMs: number | null }) {
  const over = contextMs !== null && contextMs > CONTEXT_BUDGET_MS
  return (
    <Card>
      <CardHeader>
        <CardTitle>Context time budget</CardTitle>
      </CardHeader>
      {contextMs === null ? (
        <p className="mt-3 text-body-sm text-secondary">Send a request to see how long the context steps take.</p>
      ) : (
        <>
          <div className="relative mt-6">
            <span
              className="absolute -top-5 text-caption text-muted"
              style={{ right: `${100 - (CONTEXT_BUDGET_MS / TRACK_MS) * 100}%` }}
            >
              Budget {CONTEXT_BUDGET_MS} ms
            </span>
            <div className="h-2 overflow-hidden rounded-full bg-sunken ring-1 ring-border ring-inset">
              <div
                className={cn("h-full min-w-2 rounded-full", over ? "bg-warning" : "bg-action")}
                style={{ width: `${Math.min(100, (contextMs / TRACK_MS) * 100)}%` }}
              />
            </div>
            <span
              aria-hidden="true"
              className="absolute -top-1 h-4 w-0.5 bg-primary"
              style={{ left: `${(CONTEXT_BUDGET_MS / TRACK_MS) * 100}%` }}
            />
          </div>
          <p className={cn("mt-3 text-body-sm", over ? "text-warning" : "text-success")}>
            {over
              ? `Finished in ${duration(contextMs)}, over the ${CONTEXT_BUDGET_MS} ms budget`
              : `Finished in ${duration(contextMs)}, well within budget`}
          </p>
        </>
      )}
    </Card>
  )
}

export function PriceCard({ result, fullLabel }: { result: TraceResult; fullLabel: Label | null }) {
  const quick = result.cache === "miss"
  const uplift = (result.price.with / result.price.without - 1) * 100
  let nextLine: string | null = null
  if (quick && fullLabel) {
    const deal = matchDeal(fullLabel)
    const next = priceForImpression(fullLabel, deal.matched).with
    nextLine = deal.matched
      ? `With the full label and deal: ${gbp(next)} on the next request`
      : `With the full label: ${gbp(next)} on the next request`
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>Price for this impression</CardTitle>
        <SimulatedPill />
      </CardHeader>
      <div className="mt-3 grid grid-cols-2 gap-4">
        <div>
          <p className="text-caption text-secondary">Without context</p>
          <p className="text-kpi text-primary tabular-nums">{gbp(result.price.without)}</p>
        </div>
        <div>
          <p className="text-caption text-secondary">{quick ? "With quick label" : "With context"}</p>
          <p className="text-kpi text-primary tabular-nums">{gbp(result.price.with)}</p>
        </div>
      </div>
      <p className="mt-1 flex items-center gap-1 text-caption text-success">
        <ArrowUp aria-hidden="true" className="size-3" />
        {pct(uplift)} higher CPM with context
      </p>
      {nextLine && <p className="mt-2 text-caption text-muted">{nextLine}</p>}
    </Card>
  )
}

function dealText(label: Label) {
  const m = matchDeal(label)
  return m.matched ? m.deal.shortName : "None"
}

export function LabelUpgradeCard({ quick, full }: { quick: Label; full: Label | null }) {
  const reduce = useReducedMotion()
  const rows: { field: string; quick: string; full?: string; quickUnknown?: boolean; mono?: boolean }[] = [
    { field: "Topic", quick: topicLeaf(quick.primary_topic), full: full ? topicLeaf(full.primary_topic) : undefined },
    {
      field: "Intent",
      quick: intentLabel(quick.intent_stage),
      quickUnknown: quick.intent_stage === "unknown",
      full: full ? intentLabel(full.intent_stage) : undefined,
    },
    { field: "Confidence", quick: confidence(quick.confidence), full: full ? confidence(full.confidence) : undefined, mono: true },
    { field: "Deal", quick: dealText(quick), quickUnknown: true, full: full ? dealText(full) : undefined },
  ]
  return (
    <Card className="overflow-hidden p-0">
      <CardHeader className="px-4 pt-4 pb-3">
        <CardTitle>Label upgrade</CardTitle>
        {full && <LabelBadge type="full" />}
      </CardHeader>
      <table className="w-full table-fixed text-body-sm">
        <thead className="bg-sunken text-left text-caption text-secondary">
          <tr className="border-y border-border">
            <th scope="col" className="h-9 w-[30%] px-4 font-medium">Field</th>
            <th scope="col" className="h-9 px-3 font-medium">Quick</th>
            <th scope="col" className="h-9 px-3 font-medium">Full</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.field} className="border-b border-border last:border-b-0">
              <th scope="row" className="h-11 px-4 text-left font-normal text-primary">{r.field}</th>
              <td className={cn("px-3", r.quickUnknown ? "text-muted" : "text-primary", r.mono && "font-mono text-mono")}>{r.quick}</td>
              <td className={cn("px-3 text-primary", r.mono && "font-mono text-mono")}>
                {r.full === undefined ? (
                  <span aria-label="Waiting for full analysis" className="block h-3 w-16 animate-pulse rounded-sm bg-nav-active" />
                ) : (
                  <motion.span
                    initial={reduce ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
                  >
                    {r.full}
                  </motion.span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  )
}

export function RecentRequestsCard({
  recent,
  selectedId,
  onSelect,
}: {
  recent: TraceResult[]
  selectedId: string | null
  onSelect: (r: TraceResult) => void
}) {
  return (
    <Card className="overflow-hidden p-0">
      <CardHeader className="px-4 pt-4 pb-2">
        <CardTitle>Recent requests</CardTitle>
      </CardHeader>
      {recent.length === 0 ? (
        <p className="px-4 pb-4 text-body-sm text-secondary">Requests you send appear here, newest first.</p>
      ) : (
        <ul>
          {recent.map((r) => (
            <li key={r.id} className="border-t border-border first:border-t-0">
              <button
                onClick={() => onSelect(r)}
                aria-current={r.id === selectedId ? "true" : undefined}
                aria-label={`Replay ${r.path}, ${r.cache === "hit" ? "cache hit" : "quick label"}, ${duration(r.contextMs)}`}
                className={cn(
                  "flex h-11 w-full items-center gap-2 px-4 text-left transition-colors",
                  r.id === selectedId ? "bg-action-tint" : "hover:bg-sunken"
                )}
              >
                <span className="min-w-0 flex-1 truncate font-mono text-mono text-primary">{r.path}</span>
                <ResultPill kind={r.cache === "hit" ? "hit" : "quick"} />
                <span className="w-12 shrink-0 text-right font-mono text-mono text-secondary tabular-nums">{duration(r.contextMs)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
