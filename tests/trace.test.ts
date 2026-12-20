import { describe, expect, it } from "vitest"
import { adRequest, contextLookup } from "@/lib/server/ad-request"
import { quickLabel } from "@/lib/quick-label"
import { runTrace } from "@/lib/trace"
import type { Label } from "@/lib/types"

const URL_ = "https://www.homeandhammer.example/kitchens/kitchen-renovation-cost-guide"
const full: Label = {
  ...quickLabel(URL_),
  label_type: "full",
  primary_topic: "Home & Garden > Home Improvement",
  intent_stage: "ready_to_buy",
  suitability: "safe",
  confidence: 0.9,
  keywords: ["kitchen renovation", "cost", "budget", "fitted kitchen", "worktops"],
}

/** A clock that moves 0.5 ms each time it is read, so every step has a known time. */
function ticking() {
  let t = 1000
  return () => (t += 0.5)
}

describe("runTrace", () => {
  it("gives seven steps in order, timed by the clock, with the last two simulated", async () => {
    const r = await runTrace(`${URL_}?utm_source=news`, "homeandhammer.example", {
      lookup: async () => ({ found: true, label: full, source: "memory" }),
      clock: ticking(),
    })
    expect(r.steps.map((s) => s.id)).toEqual(["received", "clean", "lookup", "labels", "deal", "sent", "auction"])
    expect(r.steps.map((s) => s.kind)).toEqual(["measured", "measured", "measured", "measured", "measured", "simulated", "simulated"])
    expect(r.steps.slice(0, 5).map((s) => s.elapsedMs)).toEqual([0, 0.5, 1, 1.5, 2])
    expect(r.contextMs).toBe(2)
    expect(r.steps[1].description).toBe("Tracking parameters removed (utm_source)")
    expect(r.cache).toBe("hit")
    expect(r.url).toBe(URL_)
  })

  it("matches the deal on a hit and adds it to the bid request", async () => {
    const r = await runTrace(URL_, "homeandhammer.example", { lookup: async () => ({ found: true, label: full, source: "memory" }) })
    expect(r.deal.matched).toBe(true)
    expect(r.addedPaths).toContain("imp.0.pmp")
    expect(r.steps[4].description).toMatch(/UKD-HOME-01/)
    expect(r.price.with).toBeGreaterThan(r.price.without)
    expect(r.contextMs).toBeLessThan(100)
  })

  it("on a miss uses the quick label, with amber lookup and deal steps", async () => {
    const quick = quickLabel(URL_)
    const r = await runTrace(URL_, "homeandhammer.example", { lookup: async () => ({ found: false, quick }) })
    expect(r.cache).toBe("miss")
    expect(r.label).toBe(quick)
    expect(r.steps.filter((s) => s.state === "fallback").map((s) => s.id)).toEqual(["lookup", "deal"])
    expect(r.steps[2].description).toBe("Not in cache: quick labels applied from the address and title")
    expect(r.steps[4].description).toBe("No deal until the page is fully labelled")
    expect(r.addedPaths).not.toContain("imp.0.pmp")
  })

  it("keeps the simulated auction stable for a URL", async () => {
    const deps = { lookup: async () => ({ found: true as const, label: full, source: "memory" as const }) }
    const [a, b] = await Promise.all([runTrace(URL_, "homeandhammer.example", deps), runTrace(URL_, "homeandhammer.example", deps)])
    expect(a.steps[6]).toEqual(b.steps[6])
    expect(a.steps[6].elapsedMs).toBeGreaterThanOrEqual(60)
    expect(a.steps[6].elapsedMs).toBeLessThan(95)
  })
})

describe("server context lookup (D7)", () => {
  it("is a hit from memory only for a full label", async () => {
    const memory = new Map([[URL_, full]])
    expect(await contextLookup(URL_, undefined, { memory, read: async () => full })).toMatchObject({ found: true, source: "memory" })
    expect(await contextLookup(URL_, undefined, { memory: new Map(), read: async () => full })).toMatchObject({ found: true, source: "store" })
  })

  it("misses with a quick label from the address and title when only a quick label or nothing is stored", async () => {
    const stored = quickLabel(URL_)
    const r = await contextLookup(URL_, "Kitchen renovation costs in 2026", { memory: new Map(), read: async () => stored })
    expect(r).toMatchObject({ found: false, quick: { label_type: "quick", title: "Kitchen renovation costs in 2026" } })
    expect(await contextLookup(URL_, undefined, { memory: new Map(), read: async () => null })).toMatchObject({ found: false })
  })

  it("serves the next request from the cache once the full label is stored", async () => {
    const store = new Map<string, Label>()
    const deps = { memory: store, read: async (u: string) => store.get(u) ?? null }
    expect((await adRequest(URL_, "homeandhammer.example", undefined, deps)).cache).toBe("miss")
    store.set(URL_, full)
    const second = await adRequest(URL_, "homeandhammer.example", undefined, deps)
    expect(second.cache).toBe("hit")
    expect(second.steps[2].description).toBe("Found in the context store: full label")
  })
})
