import { categoryFor, topicLeaf } from "@/data/categories"
import { matchDeal } from "@/lib/deals"
import type { Deal, PageRecord, SiteRecord } from "@/lib/types"

/* Figures for the site overview (Brief §7 screen 2), computed from the site's labels. */

export function labelledPages(site: SiteRecord): (PageRecord & { label: NonNullable<PageRecord["label"]> })[] {
  return site.pages.filter((p): p is PageRecord & { label: NonNullable<PageRecord["label"]> } => Boolean(p.label))
}

export function overviewStats(site: SiteRecord) {
  const pages = labelledPages(site)
  const full = pages.filter((p) => p.label.label_type === "full")
  const quick = pages.length - full.length
  const highConfidence = full.length === 0 ? 0 : full.filter((p) => p.label.confidence >= 0.7).length / full.length

  const deals = new Map<string, { deal: Deal; pages: number }>()
  for (const p of pages) {
    const m = matchDeal(p.label)
    if (m.matched) deals.set(m.deal.id, { deal: m.deal, pages: (deals.get(m.deal.id)?.pages ?? 0) + 1 })
  }

  const topics = new Map<string, number>()
  for (const p of pages) {
    const leaf = topicLeaf(p.label.primary_topic)
    topics.set(leaf, (topics.get(leaf) ?? 0) + 1)
  }

  const outsidePilot = full.filter((p) => categoryFor(p.label.primary_topic).outsidePilot).length
  return {
    total: pages.length,
    full: full.length,
    quick,
    highConfidencePct: Math.round(highConfidence * 100),
    deals: [...deals.values()].sort((a, b) => b.pages - a.pages),
    topics: [...topics.entries()].map(([topic, count]) => ({ topic, count })).sort((a, b) => b.count - a.count),
    /** Plan D23: out of pilot when more than half the full labels are News & Politics or Other. */
    outOfPilot: full.length > 0 && outsidePilot / full.length > 0.5,
  }
}
