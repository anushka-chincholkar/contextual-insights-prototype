import { describe, expect, it } from "vitest"
import { labelChanges } from "@/lib/label-page"
import { quickLabel } from "@/lib/quick-label"

describe("labelChanges", () => {
  it("lists topic, intent and confidence changes in panel order, by their readable names", () => {
    const before = quickLabel("https://x.example/p/hybrid-vs-ev-guide")
    const after = {
      ...before,
      label_type: "full" as const,
      primary_topic: "Automotive > Electric Vehicles",
      intent_stage: "comparing" as const,
      confidence: 0.86,
    }
    expect(labelChanges({ ...before, primary_topic: "Other", intent_stage: "unknown", confidence: 0.3 }, after)).toEqual([
      { field: "Topic", from: "Other", to: "Electric Vehicles" },
      { field: "Intent", from: "Unknown", to: "Comparing" },
      { field: "Confidence", from: "0.30", to: "0.86" },
    ])
  })

  it("always shows confidence, even when nothing else changed", () => {
    const l = quickLabel("https://x.example/kitchens/best-induction-hobs")
    expect(labelChanges(l, { ...l, label_type: "full", confidence: 0.9 })).toEqual([{ field: "Confidence", from: "0.45", to: "0.90" }])
  })
})
