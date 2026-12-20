"use client"

import * as React from "react"
import { Check, LoaderCircle } from "lucide-react"
import { motion, useReducedMotion } from "motion/react"
import { SimulatedPill } from "@/components/chips/chips"
import { elapsed } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { TraceStep } from "@/lib/types"

/*
 * Brief §6, Timeline step: a 24px circle, the step name (body 600), a one-line description
 * (body-sm secondary) and the elapsed time on the right in mono. States: pending, running,
 * done, simulated (done plus the chip) and fallback (amber, for a cache miss). Icons as well
 * as colour mark each state (Brief §9).
 */
export type StepView = TraceStep & {
  status: "pending" | "running" | "final"
  /** Replaces the elapsed milliseconds, for the background step 8 ("+6 s"). */
  timeText?: string
}

function Circle({ step, index }: { step: StepView; index: number }) {
  const base = "flex size-6 shrink-0 items-center justify-center rounded-full text-caption"
  if (step.status === "pending")
    return <span className={cn(base, "border-2 border-border-input bg-surface text-muted")}>{index + 1}</span>
  if (step.status === "running")
    return (
      <span className={cn(base, "border-2 border-action bg-surface")}>
        <LoaderCircle aria-hidden="true" className="size-3.5 animate-spin text-action" />
      </span>
    )
  if (step.state === "fallback")
    return (
      <span className={cn(base, "bg-warning font-bold text-white")} aria-hidden="true">
        !
      </span>
    )
  return (
    <span className={cn(base, "bg-action text-white")}>
      <Check aria-hidden="true" className="size-3.5" strokeWidth={3} />
    </span>
  )
}

const STATUS_TEXT = { pending: "Pending", running: "In progress" } as const

export function Timeline({ steps }: { steps: StepView[] }) {
  const reduce = useReducedMotion()
  return (
    <ol className="mt-2">
      {steps.map((step, i) => {
        const final = step.status === "final"
        return (
          <motion.li
            key={step.id}
            initial={false}
            animate={{ opacity: step.status === "pending" ? 0.55 : 1 }}
            transition={{ duration: reduce ? 0 : 0.32, ease: [0.2, 0, 0, 1] }}
            className="flex gap-3 border-b border-border py-3 last:border-b-0"
          >
            <Circle step={step} index={i} />
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2 text-body font-semibold text-primary">
                {step.name}
                {step.kind === "simulated" && final && <SimulatedPill />}
                <span className="sr-only">
                  {step.status !== "final"
                    ? `, ${STATUS_TEXT[step.status]}`
                    : step.state === "fallback"
                      ? ", fallback"
                      : ", done"}
                </span>
              </p>
              <p className="mt-0.5 text-body-sm text-secondary">{final || step.status === "running" ? step.description : ""}</p>
            </div>
            <span className="shrink-0 pt-0.5 font-mono text-mono text-secondary tabular-nums">
              {final ? (step.timeText ?? elapsed(step.elapsedMs)) : ""}
            </span>
          </motion.li>
        )
      })}
    </ol>
  )
}
