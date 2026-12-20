"use client"

import { create } from "zustand"
import { announce } from "@/lib/announce"
import { estimateUpliftRange } from "@/lib/price"
import { classifyUntilSettled, enqueue } from "@/lib/queue"
import { useStore } from "@/lib/store"
import { topicLeaf } from "@/data/categories"
import type { Label } from "@/lib/types"

/*
 * "Label this page" (Plan D12, D13): a quick-labelled page is sent through the shared queue as an
 * upgrade. When the full label lands, the site row is replaced in place (the table and panel
 * crossfade) and the panel lists what changed. Kept in memory only: after a reload the button
 * is simply offered again.
 */
export type Change = { field: string; from: string; to: string }

export type Request =
  | { status: "waiting" | "analysing" }
  | { status: "done"; changes: Change[] }
  | { status: "unreadable" | "budget" | "failed"; message: string }

type State = { requests: Record<string, Request> }
export const useLabelRequests = create<State>(() => ({ requests: {} }))

const set = (url: string, request: Request) =>
  useLabelRequests.setState((s) => ({ requests: { ...s.requests, [url]: request } }))

const INTENT: Record<string, string> = {
  researching: "Researching",
  comparing: "Comparing",
  ready_to_buy: "Ready to buy",
  unknown: "Unknown",
}

/** What a reader would notice between two labels, in panel order. */
export function labelChanges(before: Label, after: Label): Change[] {
  const out: Change[] = []
  if (before.primary_topic !== after.primary_topic)
    out.push({ field: "Topic", from: topicLeaf(before.primary_topic), to: topicLeaf(after.primary_topic) })
  if (before.intent_stage !== after.intent_stage)
    out.push({ field: "Intent", from: INTENT[before.intent_stage], to: INTENT[after.intent_stage] })
  if (before.suitability !== after.suitability) out.push({ field: "Suitability", from: before.suitability, to: after.suitability })
  out.push({ field: "Confidence", from: before.confidence.toFixed(2), to: after.confidence.toFixed(2) })
  return out
}

export const SITE_ALLOWANCE_USED = "Today's full analyses for this site are used up, so this page keeps its quick label. Try again tomorrow."
const DAILY_ALLOWANCE_USED = "Today's page analysis allowance is used up, so this page keeps its quick label. Try again tomorrow."

export async function labelThisPage(domain: string, url: string) {
  const current = useLabelRequests.getState().requests[url]
  if (current?.status === "waiting" || current?.status === "analysing") return
  const before = useStore.getState().sites[domain]?.pages.find((p) => p.url === url)?.label
  if (!before) return

  set(url, { status: "waiting" })
  const outcome = await enqueue(() =>
    classifyUntilSettled(url, domain, "upgrade", {
      onWaiting: () => set(url, { status: "waiting" }),
      onAnalysing: () => set(url, { status: "analysing" }),
    })
  )

  switch (outcome.kind) {
    case "full": {
      const store = useStore.getState()
      store.patchSitePage(domain, url, { state: "full", label: outcome.label })
      const site = useStore.getState().sites[domain]
      if (site) store.patchSite(domain, { estimatedUplift: estimateUpliftRange(site.pages.flatMap((p) => (p.label ? [p.label] : []))) })
      set(url, { status: "done", changes: labelChanges(before, outcome.label) })
      announce("Full label ready.")
      return
    }
    case "quick": {
      if (outcome.why === "budget") {
        const message = outcome.scope === "site" ? SITE_ALLOWANCE_USED : DAILY_ALLOWANCE_USED
        set(url, { status: "budget", message })
        announce(message)
        return
      }
      const message = `${outcome.reason ?? "We couldn't read the page"}, so it keeps its quick label.`
      set(url, { status: "unreadable", message })
      announce(message)
      return
    }
    case "failed":
      set(url, { status: "failed", message: outcome.message })
      announce(outcome.message)
      return
    case "cancelled":
      return
  }
}
