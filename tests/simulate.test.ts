import { describe, expect, it } from "vitest"
import { EXAMPLES } from "@/data/examples"
import { quickLabel } from "@/lib/quick-label"
import { dealForTopic, sectionAction, simulateReport, simulateSections } from "@/lib/simulate"
import type { Label } from "@/lib/types"

const labelsOf = (i: number) => [...EXAMPLES[i].full, ...EXAMPLES[i].quick]
const full = (path: string, extra: Partial<Label>): Label => ({ ...quickLabel(`https://s.example${path}`), label_type: "full", ...extra })

describe("simulateReport", () => {
  it("gives identical output for the same input, so numbers are stable on reload", () => {
    expect(simulateReport("a.example", labelsOf(0))).toEqual(simulateReport("a.example", labelsOf(0)))
  })

  it("differs between domains with the same pages", () => {
    const a = simulateReport("a.example", labelsOf(0))!
    const b = simulateReport("b.example", labelsOf(0))!
    expect(a.sections.map((s) => s.pageviews)).not.toEqual(b.sections.map((s) => s.pageviews))
  })

  it("orders identified above contextual, and contextual at or above control, in every section", () => {
    for (const i of EXAMPLES.keys()) {
      for (const s of simulateReport(EXAMPLES[i].domain, labelsOf(i))!.sections) {
        expect(s.identifiedRpm).toBeGreaterThan(s.contextualRpm)
        expect(s.contextualRpm).toBeGreaterThanOrEqual(s.controlRpm)
      }
    }
  })

  it("keeps pageviews and ID-less share in range, and flags three underpriced sections with actions", () => {
    const r = simulateReport(EXAMPLES[0].domain, labelsOf(0))!
    for (const s of r.sections) {
      expect(s.pageviews).toBeGreaterThanOrEqual(40_000)
      expect(s.pageviews).toBeLessThanOrEqual(700_000)
      expect(s.idlessShare).toBeGreaterThanOrEqual(0.45)
      expect(s.idlessShare).toBeLessThanOrEqual(0.6)
    }
    expect(r.underpriced).toHaveLength(Math.min(3, r.sections.length))
    expect(r.underpriced.every((s) => typeof s.action === "string" && s.action.length > 0)).toBe(true)
  })

  it("prices a finance section above a food section", () => {
    const finance = Array.from({ length: 3 }, (_, i) =>
      full(`/money/p${i}`, { primary_topic: "Personal Finance > Savings & Investing", intent_stage: "comparing", confidence: 0.85 })
    )
    const food = Array.from({ length: 3 }, (_, i) =>
      full(`/food/p${i}`, { primary_topic: "Food & Drink > Recipes", intent_stage: "comparing", confidence: 0.85 })
    )
    const [f, d] = [simulateSections("s.example", finance)[0], simulateSections("s.example", food)[0]]
    expect(f.controlRpm).toBeGreaterThan(d.controlRpm)
  })

  it("puts RPM in the mockup's range: Home & Garden control about £2.70", () => {
    const home = simulateSections("s.example", [full("/kitchens/a", { primary_topic: "Home & Garden > Home Improvement" })])[0]
    expect(home.controlRpm).toBeGreaterThan(2.5)
    expect(home.controlRpm).toBeLessThan(2.9)
  })

  it("leaves restricted pages out and returns null with nothing to report", () => {
    expect(simulateReport("s.example", [full("/x/a", { suitability: "restricted" })])).toBeNull()
    expect(simulateReport("s.example", [])).toBeNull()
  })
})

describe("suggested actions, first rule that applies", () => {
  const kitchen = (extra: Partial<Label>) => full(`/kitchens/${Math.random()}`, { primary_topic: "Home & Garden > Home Improvement", ...extra })

  it("a deal category with quick-labelled pages and no matched page", () => {
    expect(sectionAction([quickLabel("https://s.example/kitchens/our-kitchen-tiles-and-worktops")])).toBe(
      "Eligible for the UK Home Renovation Intent deal once fully labelled"
    )
  })
  it("a page that matches a deal", () => {
    expect(sectionAction([kitchen({ intent_stage: "comparing", confidence: 0.9 })])).toBe("Eligible for the UK Home Renovation Intent deal")
  })
  it("mostly researching pages", () => {
    expect(
      sectionAction([
        full("/news/a", { primary_topic: "News & Politics", intent_stage: "researching", confidence: 0.9 }),
        full("/news/b", { primary_topic: "News & Politics", intent_stage: "researching", confidence: 0.9 }),
      ])
    ).toBe("Mostly researching-stage pages: add buying guides")
  })
  it("uncertain labels", () => {
    expect(sectionAction([full("/news/a", { primary_topic: "News & Politics", intent_stage: "comparing", confidence: 0.5 })])).toBe(
      "Labels are uncertain here: add clearer titles and descriptions"
    )
  })
  it("maps parent-only topics to the deal under them", () => {
    expect(dealForTopic("Home & Garden")?.id).toBe("UKD-HOME-01")
    expect(dealForTopic("Automotive > Car Maintenance")).toBeNull()
    expect(dealForTopic("News & Politics")).toBeNull()
  })
})
