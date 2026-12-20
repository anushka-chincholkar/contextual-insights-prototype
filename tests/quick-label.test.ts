import { describe, expect, it } from "vitest"
import { estimateUpliftRange } from "@/lib/price"
import { matchDeal } from "@/lib/deals"
import { intentFromText, quickLabel, titleFromSlug, topicFromText } from "@/lib/quick-label"
import { CATEGORIES } from "@/data/categories"
import { DICTIONARY } from "@/data/quick-label-dictionary"
import { EXAMPLES } from "@/data/examples"

const q = (path: string, title?: string) => quickLabel(`https://x.example${path}`, title)

describe("intent cues (D11)", () => {
  it.each([
    ["best induction hobs", "comparing"],
    ["kitchen renovation cost", "ready_to_buy"],
    ["how to tile a bathroom", "researching"],
    ["our kitchen story", "unknown"],
    ["hybrid vs ev guide", "comparing"],
    ["electric car buying guide", "comparing"],
    ["how to negotiate a car lease", "ready_to_buy"],
    ["honda civic hybrid review", "comparing"],
    ["future of solid state batteries", "researching"],
  ])("%s → %s", (text, intent) => expect(intentFromText(text)).toBe(intent))
})

describe("topics (D24)", () => {
  it.each([
    ["/kitchens/best-induction-hobs-2026", "Home & Garden > Home Improvement"],
    ["/garden/lawn-care-tips-for-spring-plants", "Home & Garden > Gardening"],
    ["/mortgages/fixed-rate-vs-tracker-mortgage", "Personal Finance > Mortgages"],
    ["/money/best-easy-access-savings-isa", "Personal Finance > Savings & Investing"],
    ["/insurance/cheap-car-insurance-quotes", "Personal Finance > Insurance"],
    ["/ev/best-electric-car-charger-for-home", "Automotive > Electric Vehicles"],
    ["/reviews/used-car-dealer-pcp-deals", "Automotive > Car Buying"],
    ["/recipes/easy-vegan-curry-recipe", "Food & Drink > Recipes"],
    ["/travel/cheap-flights-and-hotels", "Travel > Travel Planning"],
    ["/tech/best-laptops-and-headphones", "Technology & Computing > Consumer Electronics"],
    ["/family/best-pushchair-for-toddler", "Family & Parenting"],
    ["/health/beginners-yoga-workout", "Health & Fitness"],
    ["/news/election-results-parliament", "News & Politics"],
  ])("%s → %s", (path, topic) => expect(q(path).primary_topic).toBe(topic))

  it("stays at the parent with only one subcategory hit", () => {
    expect(q("/home/our-new-sofa").primary_topic).toBe("Home & Garden")
  })

  it("gives Other, at the lowest confidence, when nothing matches", () => {
    expect(q("/")).toMatchObject({ primary_topic: "Other", confidence: 0.3 })
    expect(q("/p/12345").primary_topic).toBe("Other")
  })

  it("uses the title and description, not just the address", () => {
    expect(quickLabel("https://x.example/p/123", "Fixed vs tracker mortgage: which is right for you?").primary_topic).toBe(
      "Personal Finance > Mortgages"
    )
    expect(quickLabel("https://x.example/p/123", undefined, "Our pick of the best air fryers and slow cookers").primary_topic).toBe(
      "Food & Drink > Cooking Equipment"
    )
  })

  it("matches whole words only", () => {
    // "scar" must not count as "car", nor "evening" as "ev".
    expect(topicFromText("scar evening")).toEqual({ topic: "Other", hits: 0 })
  })

  it("only names topics that exist in the category list", () => {
    const parents = new Map(CATEGORIES.map((c) => [c.parent, c.subs]))
    for (const e of DICTIONARY) {
      expect(parents.has(e.parent), e.parent).toBe(true)
      if (e.sub) expect(parents.get(e.parent), e.sub).toContain(e.sub)
    }
  })
})

describe("confidence, suitability and deals", () => {
  it("is 0.30 plus 0.05 per hit, capped at 0.50", () => {
    expect(q("/home/sofa").confidence).toBe(0.4)
    expect(q("/kitchens/best-induction-hobs-2026").confidence).toBe(0.45)
    expect(q("/kitchen/bathroom-renovation-extension-loft-conversion-worktop-tiling").confidence).toBe(0.5)
  })

  it("marks health, credit and debt sensitive and adult pages restricted", () => {
    expect(q("/health/sleep-tips").suitability).toBe("sensitive")
    expect(q("/money/debt-consolidation-loans").suitability).toBe("sensitive")
    expect(q("/money/credit-card-balance-transfer").suitability).toBe("sensitive")
    expect(q("/nsfw/explicit-gallery").suitability).toBe("restricted")
    expect(q("/kitchens/best-induction-hobs").suitability).toBe("safe")
  })

  it("never earns a deal", () => {
    expect(matchDeal(q("/kitchens/kitchen-renovation-cost-guide")).matched).toBe(false)
  })

  it("is deterministic apart from its timestamp", () => {
    const a = q("/kitchens/best-induction-hobs")
    const b = q("/kitchens/best-induction-hobs")
    expect({ ...a, created_at: 0 }).toEqual({ ...b, created_at: 0 })
  })
})

describe("title and keywords", () => {
  it("derives a title and keywords from the slug", () => {
    expect(titleFromSlug("https://x.example/kitchens/kitchen-renovation-cost-guide")).toBe("Kitchen renovation cost guide")
    const l = q("/kitchens/best-induction-hobs-2026")
    expect(l).toMatchObject({ label_type: "quick", section: "/kitchens", intent_stage: "comparing" })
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

describe("car makes", () => {
  it.each([
    ["/reviews/porsche-911-carrera-gts", "Automotive"],
    ["/comparisons/rivian-r1s-vs-tesla-model-x", "Automotive"],
    ["/reviews/tesla-model-3-long-range-charging", "Automotive > Electric Vehicles"],
    ["/reviews/hyundai-ioniq-5-n", "Automotive"],
    ["/reviews/mazda-cx-90-phev", "Automotive"],
  ])("%s → %s", (path, topic) => expect(q(path).primary_topic).toBe(topic))
})
