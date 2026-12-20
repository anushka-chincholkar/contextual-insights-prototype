import { topicLeaf } from "@/data/categories"
import { buildAfter, buildBefore } from "@/lib/bid-request"
import { matchDeal } from "@/lib/deals"
import { gbp } from "@/lib/format"
import { priceForImpression } from "@/lib/price"
import { between, seeded } from "@/lib/seed"
import { cleanUrlDetailed, pathOf } from "@/lib/url"
import type { Label, TraceResult, TraceStep } from "@/lib/types"

/*
 * One anonymous ad request, traced (PRD F6, Plan §6 trace.ts and §3.1). The first five steps run
 * the real code and are timed with the clock passed in (performance.now): clean the URL, look up
 * the context, attach the labels, match a deal. "Sent to buyers" and "Auction result" are
 * simulated, seeded by URL, and marked so. Pure apart from the lookup, so it runs on the server
 * for real sites (memory map, then Blobs) and in the browser for the example sites.
 */
export type Lookup =
  | { found: true; label: Label; source: "memory" | "store" | "example" }
  | { found: false; quick: Label }

export type TraceDeps = {
  /**
   * Context lookup for a cleaned URL: a stored label, or the quick label to use instead. A lookup
   * that needs no I/O may answer synchronously, so no scheduling delay is counted as lookup time.
   */
  lookup: (url: string) => Lookup | Promise<Lookup>
  clock?: () => number
  now?: () => number
}

const SOURCE: Record<string, string> = {
  memory: "Found in the context store",
  store: "Found in the context store (read from storage)",
  example: "Found in the context store",
}

export async function runTrace(input: string, domain: string, deps: TraceDeps): Promise<TraceResult> {
  const clock = deps.clock ?? (() => performance.now())
  const now = deps.now ?? Date.now
  const t0 = clock()
  const at = () => Math.round((clock() - t0) * 100) / 100

  const { url, removedParams } = cleanUrlDetailed(input)
  const tClean = at()

  const pending = deps.lookup(url)
  const found = pending instanceof Promise ? await pending : pending
  const label = found.found ? found.label : found.quick
  const miss = !found.found
  const tLookup = at()

  // Labels first (category, keywords, intent), then the deal decision adds the private deal.
  const before = buildBefore(url, domain)
  buildAfter(before, label, { matched: false, reason: "" })
  const tLabels = at()
  const decided = matchDeal(label)
  const { after, addedPaths } = buildAfter(before, label, decided)
  const tDeal = at()

  const price = priceForImpression(label, decided.matched)
  const rand = seeded(`trace:${url}`)
  const tSent = tDeal + between(rand, 0.2, 0.5)
  const tAuction = Math.round(between(rand, 60, 95) * 10) / 10
  const isFull = label.label_type === "full"

  const lookupText = miss
    ? "Not in cache: quick labels applied from the address and title"
    : `${SOURCE[found.source]}: ${isFull ? "full" : "quick"} label`

  const steps: TraceStep[] = [
    { id: "received", name: "Ad request received", description: "Anonymous request from Safari on iPhone, no user ID", elapsedMs: 0, kind: "measured", state: "done" },
    {
      id: "clean",
      name: "URL cleaned",
      description: removedParams.length > 0 ? `Tracking parameters removed (${removedParams.join(", ")})` : "Address already clean",
      elapsedMs: tClean,
      kind: "measured",
      state: "done",
    },
    { id: "lookup", name: "Context lookup", description: lookupText, elapsedMs: tLookup, kind: "measured", state: miss ? "fallback" : "done" },
    {
      id: "labels",
      name: "Labels attached",
      description: isFull
        ? `Topic added: ${topicLeaf(label.primary_topic)} · ${label.keywords.length} keywords`
        : `Quick topic added: ${topicLeaf(label.primary_topic)}`,
      elapsedMs: tLabels,
      kind: "measured",
      state: "done",
    },
    {
      id: "deal",
      name: "Deal matched",
      description: decided.matched ? `${decided.deal.name} (${decided.deal.id})` : decided.reason,
      elapsedMs: tDeal,
      kind: "measured",
      state: miss ? "fallback" : "done",
    },
    { id: "sent", name: "Sent to buyers", description: "Enriched request sent to 6 buyers", elapsedMs: Math.round(tSent * 100) / 100, kind: "simulated", state: "simulated" },
    { id: "auction", name: "Auction result", description: `Won at ${gbp(price.with)} CPM`, elapsedMs: tAuction, kind: "simulated", state: "simulated" },
  ]

  return {
    id: `${now().toString(36)}-${Math.floor(rand() * 1e6).toString(36)}`,
    domain,
    url,
    path: pathOf(url),
    requestedAt: now(),
    cache: miss ? "miss" : "hit",
    steps,
    contextMs: tDeal,
    label,
    deal: decided,
    before,
    after,
    addedPaths,
    price,
  }
}
