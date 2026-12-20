/*
 * Shared shapes (PRD §6 classification output, Plan §6 types). The UI, deal matching,
 * bid request and report all read from these. zod schemas arrive with the real routes in P2.
 */

export type LabelType = "quick" | "full"
/** `unknown` is allowed for quick labels only (Plan D11). */
export type Intent = "researching" | "comparing" | "ready_to_buy" | "unknown"
export type Suitability = "safe" | "sensitive" | "restricted"
export type Sentiment = "positive" | "neutral" | "negative"

export type Label = {
  url: string
  title: string
  /** First path segment, for example "/kitchens"; "/" for the homepage. */
  section: string
  label_type: LabelType
  /** "Parent > Sub" or "Parent" (quick labels may stop at the parent, Plan D24). */
  primary_topic: string
  secondary_topics: string[]
  keywords: string[]
  intent_stage: Intent
  sentiment: Sentiment
  suitability: Suitability
  confidence: number
  language: string
  /** Epoch ms when the label was made (real labels only). */
  created_at?: number
  /** Why the label is weaker than usual, for example "Thin page: little text to read". */
  note?: string
  /** Full labels: the labelling rules that made it (lib/server/cache.ts LABEL_VERSION). Absent means 1. */
  label_version?: number
}

export type PageState = "queued" | "analysing" | "full" | "quick" | "unreadable" | "failed"

export type PageRecord = {
  url: string
  path: string
  section: string
  title: string
  state: PageState
  label?: Label
}

/** A discovered page held back from pre-crawl, for "A page we haven't seen" (Plan D8). */
export type PoolPage = {
  url: string
  path: string
  title: string
  quick: Label
  /** Example sites only: precomputed full label revealed after the scripted analysis (Plan D14). */
  full?: Label
}

export type SiteRecord = {
  domain: string
  isExample: boolean
  /** Pages found by discovery. */
  found: number
  /** Up to 5 URLs sent for full analysis. */
  chosen: string[]
  pages: PageRecord[]
  unseenPool: PoolPage[]
  /** Simulated, shown on the overview with the Simulated chip. */
  estimatedUplift: { low: number; high: number }
  analysedAt: number
  /** Shown as a banner on the overview, for example why some pages only have quick labels. */
  notice?: string
  /** Warning for unreadable pages (Brief §8 "Fetch blocked"); info otherwise. */
  noticeVariant?: "info" | "warning"
}

export type Deal = {
  id: string
  name: string
  shortName: string
  topics: string[]
  /** Empty means any stage. */
  stages: Intent[]
}

export type DealMatch =
  | { matched: true; deal: Deal; reason: string }
  | { matched: false; reason: string }

export type StepKind = "measured" | "simulated"
export type StepState = "done" | "fallback" | "simulated"

export type TraceStep = {
  id: string
  name: string
  description: string
  /** Cumulative milliseconds since the request arrived. */
  elapsedMs: number
  kind: StepKind
  state: StepState
}

export type BidRequest = Record<string, unknown>

export type TraceResult = {
  id: string
  domain: string
  url: string
  path: string
  requestedAt: number
  cache: "hit" | "miss"
  steps: TraceStep[]
  /** Clean URL through deal match: the figure checked against the budget. */
  contextMs: number
  label: Label
  deal: DealMatch
  before: BidRequest
  after: BidRequest
  addedPaths: string[]
  price: { without: number; with: number }
}

export type ReportSection = {
  section: string
  topic: string
  pageviews: number
  idlessShare: number
  contextualRpm: number
  controlRpm: number
  identifiedRpm: number
  /** Identified RPM minus contextual ID-less RPM, per 1,000 pageviews. */
  gap: number
  opportunity: number
  underpriced: boolean
  action?: string
}

export type ReportTopic = {
  topic: string
  pageviews: number
  idlessRpm: number
  identifiedRpm: number
  upliftPct: number
}

export type Report = {
  domain: string
  kpis: {
    idlessRpm: number
    idlessRpmChange: number
    upliftPct: number
    idlessSharePct: number
    underpricedCount: number
  }
  sections: ReportSection[]
  topics: ReportTopic[]
  underpriced: ReportSection[]
}

/** POST /api/classify outcomes (Plan §7). */
export type ClassifyResponse =
  | { status: "ok"; label: Label; cached: boolean }
  | { status: "wait"; retryAfterMs: number }
  | { status: "retry" }
  | { status: "unreadable"; label: Label; reason: string }
  | { status: "failed"; message: string }
  /** scope "site": this site's upgrades for today are used up (D13); otherwise the daily cap. */
  | { status: "budget"; label: Label; scope?: "daily" | "site" }

/** Error body for 4xx and 5xx responses; message is shown to the reader as is (Plan §7). */
export type ApiError = { error: { code: string; message: string } }

/** A page found by discovery, before it has a label (Plan §7 /api/discover). */
export type DiscoveredPage = { url: string; path: string; section: string; title: string }

/** What discovery decided for a site; stored in the `sites` store (Plan §3.2). */
export type SiteDiscovery = {
  domain: string
  /** Distinct pages found, before the cap. */
  found: number
  /** Up to PRECRAWL_VISIBLE_PAGES pages shown and labelled, chosen pages first. */
  visible: DiscoveredPage[]
  /** Up to MAX_PAGES_PER_SITE URLs sent for full analysis. */
  chosen: string[]
  /** Pages held back for "A page we haven't seen" (Plan D8). */
  unseenPool: DiscoveredPage[]
  source: "sitemap" | "links" | "pasted"
  createdAt: number
  /** Why discovery fell short, shown on the overview. */
  notice?: string
}

export type DiscoverResponse =
  | ({ cached: boolean; isExample: false; labels?: Label[] } & SiteDiscovery)
  | { cached: false; isExample: true; domain: string }

export type BudgetResponse = {
  llmRemaining: number
  sitesRemaining: number
  /** With ?site=: full analyses on request ("Label this page", live upgrades) left today (D13). */
  upgradesRemaining?: number
}

