import { readFileSync } from "node:fs"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { LABEL_VERSION, memoryLabels, putLabel } from "@/lib/server/cache"
import { classifyPage, type ClassifyDeps } from "@/lib/server/classify"
import type { Env } from "@/lib/server/env"
import type { GroqResult } from "@/lib/server/groq"
import { resetMemoryStores } from "@/lib/server/kv"
import { upgradesUsed } from "@/lib/server/rate-limit"

const article = readFileSync(new URL("./fixtures/article.html", import.meta.url), "utf8")
const URL_ = "https://www.hammer.example/kitchens/best-induction-hobs-2026?utm_source=news"
const CLEAN = "https://www.hammer.example/kitchens/best-induction-hobs-2026"
const env: Env = {
  groqApiKey: "test",
  groqModel: "openai/gpt-oss-20b",
  groqFallbackModel: "",
  dailyCap: 90,
  minSpacingMs: 6500,
  tpmBudget: 6500,
  pageWordLimit: 600,
  maxPagesPerSite: 5,
  visiblePages: 15,
  maxNewSitesPerVisitor: 3,
  liveUpgradesPerSite: 5,
  visitorSalt: "test-salt",
}
const output = {
  primary_topic: "Home & Garden > Home Improvement",
  secondary_topics: [],
  keywords: ["induction hob", "kitchen renovation", "hob buying guide", "energy efficiency", "cooktop"],
  intent_stage: "comparing" as const,
  sentiment: "neutral" as const,
  suitability: "safe" as const,
  confidence: 0.87,
}
const ok: GroqResult = { kind: "ok", output, tokens: 1500, remainingTokens: 6000, resetTokensMs: 5000 }

let clock = Date.UTC(2026, 11, 20, 10)
function deps(groq: GroqResult[], overrides: Partial<ClassifyDeps> = {}) {
  const calls = vi.fn(async () => groq.shift() ?? ok)
  return {
    calls,
    deps: {
      env,
      now: () => clock,
      fetchPage: async () => ({ ok: true as const, url: CLEAN, html: article, status: 200 }),
      groq: calls,
      ...overrides,
    } satisfies ClassifyDeps,
  }
}

beforeEach(() => {
  resetMemoryStores()
  memoryLabels.clear()
  clock += 3600_000
})

describe("classifyPage", () => {
  it("labels a page fully and serves the second request from the cache", async () => {
    const { deps: d, calls } = deps([ok])
    const first = await classifyPage(URL_, d)
    expect(first).toMatchObject({ status: "ok", cached: false })
    if (first.status !== "ok") return
    expect(first.label).toMatchObject({
      url: CLEAN,
      section: "/kitchens",
      label_type: "full",
      primary_topic: "Home & Garden > Home Improvement",
      language: "en",
      confidence: 0.87,
    })
    const second = await classifyPage(CLEAN, d)
    expect(second).toMatchObject({ status: "ok", cached: true })
    expect(calls).toHaveBeenCalledTimes(1)
  })

  it("retries a malformed answer once, then gives up with retry", async () => {
    const bad: GroqResult = { kind: "invalid", detail: "bad", tokens: 300 }
    const { deps: d, calls } = deps([bad, bad])
    expect(await classifyPage(URL_, d)).toEqual({ status: "retry" })
    expect(calls).toHaveBeenCalledTimes(2)
  })

  it("recovers when the retry is valid", async () => {
    const { deps: d } = deps([{ kind: "invalid", detail: "bad", tokens: 300 }, ok])
    expect((await classifyPage(URL_, d)).status).toBe("ok")
  })

  it("skips the in-request retry when under 3 s remain", async () => {
    let t = clock
    const slowClock = () => (t += 2000)
    const { deps: d, calls } = deps([{ kind: "invalid", detail: "bad", tokens: 300 }], { now: slowClock })
    expect(await classifyPage(URL_, d)).toEqual({ status: "retry" })
    expect(calls).toHaveBeenCalledTimes(1)
  })

  it("falls back to a quick label when the site blocks the reader", async () => {
    const { deps: d, calls } = deps([], { fetchPage: async () => ({ ok: false as const, kind: "blocked" as const, detail: "HTTP 403" }) })
    const r = await classifyPage(URL_, d)
    expect(r).toMatchObject({ status: "unreadable", reason: "The site blocked our reader", label: { label_type: "quick" } })
    expect(calls).not.toHaveBeenCalled()
  })

  it("refuses a page that doesn't exist instead of labelling it", async () => {
    const { deps: d } = deps([], { fetchPage: async () => ({ ok: false as const, kind: "not_found" as const, detail: "HTTP 404" }) })
    expect(await classifyPage(URL_, d)).toEqual({ status: "failed", message: "That page doesn't exist. Check the address and try again." })
  })

  it("asks the browser to wait when another call has the slot", async () => {
    const a = deps([ok])
    await classifyPage(URL_, a.deps)
    const b = deps([ok])
    const r = await classifyPage("https://www.hammer.example/kitchens/other-page", b.deps)
    expect(r).toEqual({ status: "wait", retryAfterMs: 6500 })
    expect(b.calls).not.toHaveBeenCalled()
  })

  it("returns a quick label once the daily cap is reached", async () => {
    const { deps: d } = deps([], { env: { ...env, dailyCap: 0 } })
    expect(await classifyPage(URL_, d)).toMatchObject({ status: "budget", label: { label_type: "quick" } })
  })

  it("caps confidence on a thin page and says why", async () => {
    const thin = '<html lang="en"><title>Hobs</title><body><p>Short page about hobs.</p></body></html>'
    const { deps: d } = deps([ok], { fetchPage: async () => ({ ok: true as const, url: CLEAN, html: thin, status: 200 }) })
    const r = await classifyPage(URL_, d)
    expect(r.status === "ok" && r.label.confidence).toBe(0.5)
    expect(r.status === "ok" && r.label.note).toMatch(/Thin page/)
  })

  it("says so when no API key is configured", async () => {
    const { deps: d } = deps([], { env: { ...env, groqApiKey: "" } })
    expect(await classifyPage(URL_, d)).toEqual({ status: "failed", message: "Page analysis isn't set up on this server yet." })
  })

  it("stamps new full labels with the current label version", async () => {
    const { deps: d } = deps([ok])
    const r = await classifyPage(URL_, d)
    expect(r.status === "ok" && r.label.label_version).toBe(LABEL_VERSION)
  })
})

describe("stale labels (older LABEL_VERSION)", () => {
  const old = {
    url: CLEAN,
    title: "Best induction hobs",
    section: "/kitchens",
    label_type: "full" as const,
    ...output,
    intent_stage: "researching" as const,
    language: "en",
  }

  it("relabels a page whose full label predates the current rules", async () => {
    await putLabel(old)
    const { deps: d, calls } = deps([ok])
    const r = await classifyPage(URL_, d)
    expect(calls).toHaveBeenCalledTimes(1)
    expect(r).toMatchObject({ status: "ok", cached: false, label: { intent_stage: "comparing", label_version: LABEL_VERSION } })
    const again = await classifyPage(URL_, d)
    expect(again).toMatchObject({ status: "ok", cached: true })
    expect(calls).toHaveBeenCalledTimes(1)
  })

  it("keeps serving the old full label when the page can't be read now", async () => {
    await putLabel(old)
    const { deps: d } = deps([], { fetchPage: async () => ({ ok: false as const, kind: "blocked" as const, detail: "HTTP 403" }) })
    expect(await classifyPage(URL_, d)).toMatchObject({ status: "ok", cached: true, label: { label_type: "full", intent_stage: "researching" } })
  })

  it("keeps serving the old full label once the daily allowance is used up", async () => {
    await putLabel(old)
    const { deps: d } = deps([], { env: { ...env, dailyCap: 0 } })
    expect(await classifyPage(URL_, d)).toMatchObject({ status: "ok", cached: true, label: { intent_stage: "researching" } })
  })
})

describe("upgrades on request (D13)", () => {
  const SITE = "hammer.example"
  const pages = Array.from({ length: 7 }, (_, i) => `https://www.hammer.example/kitchens/page-${i}`)

  it("allows LIVE_UPGRADES_PER_SITE model calls per site per day, then keeps the quick label", async () => {
    const { deps: d, calls } = deps([])
    for (const url of pages.slice(0, 5)) {
      clock += 10_000 // past the spacing
      expect((await classifyPage(url, { ...d, upgradeFor: SITE })).status).toBe("ok")
    }
    clock += 10_000
    const sixth = await classifyPage(pages[5], { ...d, upgradeFor: SITE })
    expect(sixth).toMatchObject({ status: "budget", scope: "site", label: { label_type: "quick" } })
    expect(calls).toHaveBeenCalledTimes(5)
    expect(await upgradesUsed(SITE, clock)).toBe(5)

    // Cache hits are free, pre-crawl doesn't draw on it, and other sites have their own.
    expect(await classifyPage(pages[0], { ...d, upgradeFor: SITE })).toMatchObject({ status: "ok", cached: true })
    clock += 10_000
    expect((await classifyPage(pages[6], d)).status).toBe("ok")
    clock += 10_000
    expect((await classifyPage("https://other.example/kitchens/a", { ...d, upgradeFor: "other.example" })).status).toBe("ok")
  })

  it("gives the upgrade back when the model call fails", async () => {
    const { deps: d } = deps([{ kind: "error", detail: "boom" }])
    expect((await classifyPage(pages[0], { ...d, upgradeFor: SITE })).status).toBe("failed")
    expect(await upgradesUsed(SITE, clock)).toBe(0)
  })
})
