import { describe, expect, it } from "vitest"
import { buildAfter, buildBefore, diffPaths } from "@/lib/bid-request"
import { addedSummary, jsonLines } from "@/lib/json-lines"
import { matchDeal } from "@/lib/deals"
import type { Label } from "@/lib/types"

const url = "https://www.example.com/kitchens/hobs"
const label: Label = {
  url,
  title: "Hobs",
  section: "/kitchens",
  label_type: "full",
  primary_topic: "Home & Garden > Home Improvement",
  secondary_topics: [],
  keywords: ["induction hob", "kitchen renovation"],
  intent_stage: "comparing",
  sentiment: "neutral",
  suitability: "safe",
  confidence: 0.9,
  language: "en",
}

describe("bid request", () => {
  it("is anonymous and stable for a URL", () => {
    const a = buildBefore(url, "example.com")
    expect(a).toEqual(buildBefore(url, "example.com"))
    expect(a.user).toEqual({})
    expect(a.tmax).toBe(100)
  })

  it("adds categories, keywords and the matched deal without touching the original", () => {
    const before = buildBefore(url, "example.com")
    const { after, addedPaths } = buildAfter(before, label, matchDeal(label))
    expect(addedPaths).toEqual(["imp.0.pmp", "site.cattax", "site.cat", "site.content"])
    expect((after.imp as { pmp: { deals: { id: string }[] } }[])[0].pmp.deals).toEqual([{ id: "UKD-HOME-01" }])
    const site = after.site as Record<string, unknown>
    expect(site.cat).toEqual(["IAB-HomeImprovement"])
    expect(site.content).toEqual({ keywords: "induction hob,kitchen renovation", language: "en" })
    expect((before.site as Record<string, unknown>).cat).toBeUndefined()
  })

  it("adds no deal object when nothing matched", () => {
    const researching = { ...label, intent_stage: "researching" as const }
    const { after, addedPaths } = buildAfter(buildBefore(url, "example.com"), researching, matchDeal(researching))
    expect(addedPaths).toEqual(["site.cattax", "site.cat", "site.content"])
    expect((after.imp as Record<string, unknown>[])[0].pmp).toBeUndefined()
  })

  it("gives a quick label only its parent category", () => {
    const quick = { ...label, label_type: "quick" as const }
    const { after } = buildAfter(buildBefore(url, "example.com"), quick, matchDeal(quick))
    expect((after.site as Record<string, unknown>).cat).toEqual(["IAB-HomeAndGarden"])
    const full = buildAfter(buildBefore(url, "example.com"), label, matchDeal(label)).after
    expect((full.site as Record<string, unknown>).cat).toEqual(["IAB-HomeImprovement"])
  })
})

describe("diffPaths", () => {
  it("lists exactly the new paths, outermost first, in document order", () => {
    const before = { a: 1, list: [{ x: 1 }], o: { keep: true } }
    const after = { a: 1, list: [{ x: 1, y: { deep: 2 } }, { z: 3 }], o: { keep: true, add: [1] }, n: null }
    expect(diffPaths(before, after)).toEqual(["list.0.y", "list.1", "o.add", "n"])
  })
  it("finds nothing when nothing was added", () => {
    const req = buildBefore(url, "example.com")
    expect(diffPaths(req, structuredClone(req))).toEqual([])
  })
})

describe("jsonLines", () => {
  it("marks added lines, including children of an added object", () => {
    const lines = jsonLines({ a: 1, site: { cat: ["X"], content: { k: "v" } } }, ["site.cat", "site.content"])
    const added = lines.filter((l) => l.added).map((l) => l.text.trim())
    expect(added).toEqual(['"cat": ["X"],', '"content": {', '"k": "v"', "}"])
    expect(lines.find((l) => l.text.includes('"a"'))?.added).toBe(false)
  })

  it("summarises the added fields in one line each", () => {
    const before = buildBefore(url, "example.com")
    const { after, addedPaths } = buildAfter(before, label, matchDeal(label))
    expect(addedSummary(after, addedPaths)).toEqual([
      '"cat": ["IAB-HomeImprovement"]',
      '"keywords": "induction hob,kitchen renovation"',
      '"deals": [{ "id": "UKD-HOME-01" }]',
    ])
  })
})
