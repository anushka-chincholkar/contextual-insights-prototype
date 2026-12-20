import { topicLeaf } from "@/data/categories"
import { buildAfter, buildBefore } from "@/lib/bid-request"
import { matchDeal } from "@/lib/deals"
import { gbp } from "@/lib/format"
import { priceForImpression } from "@/lib/price"
import { between, seeded } from "@/lib/seed"
import { cleanUrlDetailed, domainOf, isWebAddress, pathOf, INVALID_URL_MESSAGE } from "@/lib/url"
import type { Label, PoolPage, SiteRecord, TraceResult, TraceStep } from "@/lib/types"

/*
 * P1 fixture for /api/ad-request (screen 3). The lookup, enrichment and deal match run the real
 * pure code; the step timings here are scripted and seeded by URL. P6 replaces them with
 * performance.now() measurements on the server (PRD F6).
 */

export type AdRequestOutcome =
  | { ok: true; result: TraceResult; pool?: PoolPage }
  | { ok: false; message: string }

function findLabel(site: SiteRecord, url: string): { label: Label; cache: "hit" } | { pool: PoolPage; cache: "miss" } | null {
  const page = site.pages.find((p) => p.url === url && p.label)
  if (page?.label) return { label: page.label, cache: "hit" }
  const pool = site.unseenPool.find((p) => p.url === url)
  if (pool) return { pool, cache: "miss" }
  return null
}

export function runAdRequest(site: SiteRecord, input: string): AdRequestOutcome {
  if (!isWebAddress(input)) return { ok: false, message: INVALID_URL_MESSAGE }
  if (domainOf(input) !== site.domain) return { ok: false, message: `Paste a page from ${site.domain}` }

  const { url, removedParams } = cleanUrlDetailed(input)
  const found = findLabel(site, url)
  if (!found) {
    return {
      ok: false,
      message: site.isExample
        ? "This example only includes the pages on its Overview tab. Pick one of those, or use a shortcut below."
        : "We haven't found this page yet. Try a page from the Overview tab.",
    }
  }

  const label = found.cache === "hit" ? found.label : found.pool.quick
  const deal = matchDeal(label)
  const before = buildBefore(url, site.domain)
  const { after, addedPaths } = buildAfter(before, label, deal)
  const price = priceForImpression(label, deal.matched)

  // Scripted timings, stable per URL.
  const rand = seeded(`trace:${url}`)
  const tClean = between(rand, 0.2, 0.4)
  const tLookup = tClean + between(rand, 0.6, 1.2)
  const tLabels = tLookup + between(rand, 0.4, 0.6)
  const tDeal = tLabels + between(rand, 0.2, 0.4)
  const tSent = tDeal + between(rand, 0.2, 0.4)
  const tAuction = between(rand, 62, 95)

  const miss = found.cache === "miss"
  const isFull = label.label_type === "full"
  const steps: TraceStep[] = [
    { id: "received", name: "Ad request received", description: "Anonymous request from Safari on iPhone, no user ID", elapsedMs: 0, kind: "measured", state: "done" },
    {
      id: "clean",
      name: "URL cleaned",
      description: removedParams.length > 0 ? "Tracking parameters removed" : "Address already clean",
      elapsedMs: tClean,
      kind: "measured",
      state: "done",
    },
    {
      id: "lookup",
      name: "Context lookup",
      description: miss
        ? "Not in cache: quick labels applied from the address and title"
        : isFull
          ? "Found in the context store: full label"
          : "Found in the context store: quick label",
      elapsedMs: tLookup,
      kind: "measured",
      state: miss ? "fallback" : "done",
    },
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
      description: deal.matched ? `${deal.deal.name} (${deal.deal.id})` : deal.reason,
      elapsedMs: tDeal,
      kind: "measured",
      state: miss ? "fallback" : "done",
    },
    { id: "sent", name: "Sent to buyers", description: "Enriched request sent to 6 buyers", elapsedMs: tSent, kind: "simulated", state: "simulated" },
    { id: "auction", name: "Auction result", description: `Won at ${gbp(price.with)} CPM`, elapsedMs: tAuction, kind: "simulated", state: "simulated" },
  ]

  return {
    ok: true,
    pool: miss ? found.pool : undefined,
    result: {
      id: `${Date.now().toString(36)}-${Math.floor(rand() * 1e6).toString(36)}`,
      domain: site.domain,
      url,
      path: pathOf(url),
      requestedAt: Date.now(),
      cache: found.cache,
      steps,
      contextMs: tDeal,
      label,
      deal,
      before,
      after,
      addedPaths,
      price,
    },
  }
}
