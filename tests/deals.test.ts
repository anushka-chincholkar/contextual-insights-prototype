import { describe, expect, it } from "vitest"
import { DEALS, matchDeal } from "@/lib/deals"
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
    [{ primary_topic: "Other" }, "No matching deal: outside the pilot categories"],
    [{ primary_topic: "Health & Fitness" }, "No deal: sensitive content"],
    [{ suitability: "restricted" as const }, "No deal: restricted content"],
    [{ suitability: "sensitive" as const }, "No deal: sensitive content"],
    [{ primary_topic: "Personal Finance > Credit & Debt" }, "No deal: sensitive content"],
    [{ confidence: 0.69 }, "No deal: confidence below 0.7"],
    [{ primary_topic: "Home & Garden > Gardening" }, "No matching deal for Gardening"],
    [{ intent_stage: "researching" as const }, "No deal: researching-stage page"],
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

  it.each([
    ["English only before outside-pilot", { language: "de", primary_topic: "News & Politics" }, "No deal: the pilot covers English only"],
    ["outside-pilot before sensitive", { primary_topic: "Other", suitability: "sensitive" as const }, "No matching deal: outside the pilot categories"],
    ["sensitive before low confidence", { suitability: "sensitive" as const, confidence: 0.4 }, "No deal: sensitive content"],
    ["low confidence before stage", { confidence: 0.5, intent_stage: "researching" as const }, "No deal: confidence below 0.7"],
  ])("checks %s", (_, patch, reason) => {
    expect(matchDeal(label(patch)).reason).toBe(reason)
  })
})

describe("each pilot deal", () => {
  const cases: [string, string, Label["intent_stage"]][] = [
    ["UKD-HOME-01", "Home & Garden > Interior Decorating", "ready_to_buy"],
    ["UKD-FIN-01", "Personal Finance > Mortgages", "comparing"],
    ["UKD-AUTO-01", "Automotive > Electric Vehicles", "ready_to_buy"],
    ["UKD-FOOD-01", "Food & Drink > Recipes", "researching"],
    ["UKD-TRAVEL-01", "Travel > Destinations", "comparing"],
    ["UKD-TECH-01", "Technology & Computing > Smart Home", "comparing"],
  ]
  it("has one case here per deal", () => {
    expect(cases.map((c) => c[0]).sort()).toEqual(DEALS.map((d) => d.id).sort())
  })
  it.each(cases)("matches %s on %s", (id, primary_topic, intent_stage) => {
    const m = matchDeal(label({ primary_topic, intent_stage }))
    expect(m.matched && m.deal.id).toBe(id)
  })
  it("takes any stage for a deal with no stage list, and only listed stages otherwise", () => {
    expect(matchDeal(label({ primary_topic: "Food & Drink > Cooking Equipment", intent_stage: "researching" })).matched).toBe(true)
    expect(matchDeal(label({ primary_topic: "Travel > Travel Planning", intent_stage: "researching" })).matched).toBe(false)
  })
})
