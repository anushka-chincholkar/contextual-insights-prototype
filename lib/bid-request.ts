import { categoryCode, splitTopic } from "@/data/categories"
import { hashString } from "@/lib/seed"
import type { BidRequest, DealMatch, Label } from "@/lib/types"

/*
 * OpenRTB 2.6-shaped bid request for an anonymous UK Safari-on-iPhone reader, before and after
 * contextual enrichment (PRD §6). IDs are seeded by URL so the JSON is stable on reload.
 * Category codes are readable placeholders; production uses the content taxonomy's numeric IDs.
 */
const SAFARI_IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1"

export function buildBefore(url: string, domain: string): BidRequest {
  const id = hashString(`req:${url}`).toString(16).padStart(8, "0")
  return {
    id: `req-${id}`,
    imp: [
      {
        id: "1",
        tagid: "article-mpu-1",
        banner: { format: [{ w: 300, h: 250 }, { w: 320, h: 50 }] },
        bidfloorcur: "GBP",
      },
    ],
    site: {
      domain,
      page: url,
      publisher: { id: `pub-${hashString(domain).toString(16).slice(0, 6)}` },
    },
    device: { ua: SAFARI_IPHONE_UA, os: "iOS", devicetype: 4, geo: { country: "GBR" } },
    user: {},
    at: 1,
    tmax: 100,
    cur: ["GBP"],
  }
}

type Site = { content?: Record<string, unknown> } & Record<string, unknown>
type Imp = Record<string, unknown>

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null

/**
 * The paths present in `after` but not in `before`, outermost first, in document order
 * ("site.cat", "imp.0.pmp"). A new object is one path; its children aren't listed again.
 */
export function diffPaths(before: unknown, after: unknown, prefix = ""): string[] {
  if (!isObject(after)) return []
  const out: string[] = []
  for (const [key, value] of Object.entries(after)) {
    const path = prefix ? `${prefix}.${key}` : key
    const prior = isObject(before) ? (before as Record<string, unknown>)[key] : undefined
    if (prior === undefined) out.push(path)
    else out.push(...diffPaths(prior, value, path))
  }
  return out
}

/** Adds content categories, keywords, language and (when matched) the deal. */
export function buildAfter(before: BidRequest, label: Label, deal: DealMatch): { after: BidRequest; addedPaths: string[] } {
  const after = structuredClone(before) as { site: Site; imp: Imp[] } & BidRequest

  after.site.cattax = 7
  // A quick label's sub-topic is a guess, so buyers only get its parent category (Plan §6).
  const topic = label.label_type === "quick" ? splitTopic(label.primary_topic).parent : label.primary_topic
  after.site.cat = [categoryCode(topic)]
  after.site.content = { keywords: label.keywords.join(","), language: label.language }

  if (deal.matched) after.imp[0].pmp = { private_auction: 0, deals: [{ id: deal.deal.id }] }
  return { after, addedPaths: diffPaths(before, after) }
}
