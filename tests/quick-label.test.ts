import { describe, expect, it } from "vitest"
import { estimateUpliftRange } from "@/lib/price"
import { intentFromText, quickLabel, titleFromSlug } from "@/lib/quick-label"
import { EXAMPLES } from "@/data/examples"

describe("quick labels (P2 rules)", () => {
  it("infers intent from cue words, else unknown", () => {
    expect(intentFromText("best induction hobs")).toBe("comparing")
    expect(intentFromText("kitchen renovation cost")).toBe("ready_to_buy")
    expect(intentFromText("how to tile a bathroom")).toBe("researching")
    expect(intentFromText("our kitchen story")).toBe("unknown")
  })
  it("derives a title and keywords from the slug", () => {
    expect(titleFromSlug("https://x.example/kitchens/kitchen-renovation-cost-guide")).toBe("Kitchen renovation cost guide")
    const l = quickLabel("https://x.example/kitchens/best-induction-hobs-2026")
    expect(l).toMatchObject({ label_type: "quick", section: "/kitchens", intent_stage: "comparing", confidence: 0.3 })
    expect(l.keywords).toEqual(["kitchens", "induction", "hobs"])
  })
})

describe("estimateUpliftRange", () => {
  it("gives the interquartile range of page uplift", () => {
    const r = estimateUpliftRange(EXAMPLES[0].full)
    expect(r.low).toBeGreaterThan(0)
    expect(r.high).toBeGreaterThanOrEqual(r.low)
    expect(estimateUpliftRange([])).toEqual({ low: 0, high: 0 })
  })
})
