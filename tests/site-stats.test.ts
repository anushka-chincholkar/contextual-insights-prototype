import { describe, expect, it } from "vitest"
import { overviewStats } from "@/lib/site-stats"
import type { Label, SiteRecord } from "@/lib/types"

const label = (path: string, primary_topic: string, patch: Partial<Label> = {}): Label => ({
  url: `https://news.example${path}`,
  title: path,
  section: "/",
  label_type: "full",
  primary_topic,
  secondary_topics: [],
  keywords: ["a", "b", "c"],
  intent_stage: "comparing",
  sentiment: "neutral",
  suitability: "safe",
  confidence: 0.9,
  language: "en",
  ...patch,
})
const site = (labels: Label[]): SiteRecord =>
  ({
    domain: "news.example",
    isExample: false,
    pages: labels.map((l) => ({ url: l.url, path: new URL(l.url).pathname, label: l })),
  }) as unknown as SiteRecord

describe("overviewStats: out of pilot (Plan D23)", () => {
  it("is out of pilot when more than half the full labels are News & Politics or Other", () => {
    const s = overviewStats(site([label("/a", "News & Politics"), label("/b", "Other"), label("/c", "Home & Garden > Home Improvement")]))
    expect(s.outOfPilot).toBe(true)
  })
  it("stays in the pilot at exactly half", () => {
    const s = overviewStats(site([label("/a", "News & Politics"), label("/c", "Home & Garden > Home Improvement")]))
    expect(s.outOfPilot).toBe(false)
    expect(s.deals.map((d) => d.deal.id)).toEqual(["UKD-HOME-01"])
  })
  it("ignores quick labels when deciding", () => {
    const s = overviewStats(
      site([
        label("/a", "Other", { label_type: "quick", confidence: 0.3 }),
        label("/b", "Other", { label_type: "quick", confidence: 0.3 }),
        label("/c", "Home & Garden > Home Improvement"),
      ])
    )
    expect(s.outOfPilot).toBe(false)
  })
})
