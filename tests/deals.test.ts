import { describe, expect, it } from "vitest"
import { matchDeal } from "@/lib/deals"
import type { Label } from "@/lib/types"

const base: Label = {
  url: "https://www.example.com/kitchens/hobs",
  title: "Best induction hobs",
  section: "/kitchens",
  label_type: "full",
  primary_topic: "Home & Garden > Home Improvement",
  secondary_topics: [],
  keywords: ["induction hob"],
  intent_stage: "comparing",
  sentiment: "neutral",
  suitability: "safe",
  confidence: 0.86,
  language: "en",
}
const label = (patch: Partial<Label>): Label => ({ ...base, ...patch })

describe("matchDeal", () => {
  it("matches a safe, confident, fully labelled page on its sub-topic", () => {
    const m = matchDeal(base)
    expect(m.matched).toBe(true)
    if (m.matched) {
      expect(m.deal.id).toBe("UKD-HOME-01")
      expect(m.reason).toBe("Matched because: Home Improvement · Comparing · confidence 0.86")
    }
  })

  it.each([
    [{ label_type: "quick" as const }, "No deal until the page is fully labelled"],
    [{ language: "fr" }, "No deal: the pilot covers English only"],
    [{ primary_topic: "News & Politics" }, "No matching deal: outside the pilot categories"],
    [{ suitability: "restricted" as const }, "No deal: restricted content"],
    [{ suitability: "sensitive" as const }, "No deal: sensitive content"],
    [{ primary_topic: "Personal Finance > Credit & Debt" }, "No deal: sensitive content"],
    [{ confidence: 0.69 }, "No deal: confidence below 0.7"],
    [{ primary_topic: "Home & Garden > Gardening" }, "No matching deal for Gardening"],
  ])("gives the first applicable no-deal reason for %o", (patch, reason) => {
    expect(matchDeal(label(patch))).toEqual({ matched: false, reason })
  })

  it("checks the quick label before anything else", () => {
    expect(matchDeal(label({ label_type: "quick", suitability: "restricted", confidence: 0.1 })).reason).toBe(
      "No deal until the page is fully labelled"
    )
  })

  it("accepts confidence of exactly 0.7", () => {
    expect(matchDeal(label({ confidence: 0.7 })).matched).toBe(true)
  })
})
