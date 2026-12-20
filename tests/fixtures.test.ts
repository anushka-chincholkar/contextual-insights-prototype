import { describe, expect, it } from "vitest"
import { EXAMPLES } from "@/data/examples"
import { simulateReport } from "@/lib/simulate"
import { runAdRequest } from "@/lib/fixtures/ad-request"
import { siteFromExample } from "@/lib/fixtures/site"
import { matchDeal } from "@/lib/deals"

describe.each(EXAMPLES.map((e) => [e.domain, e] as const))("example %s", (_domain, example) => {
  const site = siteFromExample(example)

  it("has five fully labelled pages and quick labels for the rest", () => {
    expect(example.full).toHaveLength(5)
    expect(site.pages.every((p) => p.label)).toBe(true)
    expect(site.unseenPool.length).toBeGreaterThan(0)
  })

  it("flags exactly three underpriced sections, the ones with the largest opportunity", () => {
    const r = simulateReport(example.domain, [...example.full, ...example.quick])!
    expect(r.underpriced).toHaveLength(3)
    const minFlagged = Math.min(...r.underpriced.map((s) => s.opportunity))
    const maxOther = Math.max(...r.sections.filter((s) => !s.underpriced).map((s) => s.opportunity))
    expect(minFlagged).toBeGreaterThanOrEqual(maxOther)
    for (const s of r.sections) {
      expect(s.identifiedRpm).toBeCloseTo(s.controlRpm / 0.6, 1)
      expect(s.contextualRpm).toBeGreaterThanOrEqual(s.controlRpm)
    }
  })

  it("serves a labelled page from the cache with its deal, inside the budget", async () => {
    const out = await runAdRequest(site, `${example.full[0].url}?utm_source=test`)
    expect(out.ok).toBe(true)
    if (!out.ok) return
    expect(out.result.cache).toBe("hit")
    expect(out.result.url).toBe(example.full[0].url)
    expect(out.result.contextMs).toBeLessThan(100)
    expect(out.result.addedPaths.includes("imp.0.pmp")).toBe(matchDeal(example.full[0]).matched)
    expect(out.result.price.with).toBeGreaterThanOrEqual(out.result.price.without)
  })

  it("falls back to a quick label for an unseen page", async () => {
    const out = await runAdRequest(site, site.unseenPool[0].url)
    expect(out.ok && out.result.cache).toBe("miss")
    expect(out.ok && out.result.label.label_type).toBe("quick")
  })

  it("rejects another site's page", async () => {
    expect(await runAdRequest(site, "https://www.other.example/a")).toEqual({ ok: false, message: `Paste a page from ${site.domain}` })
  })
})
