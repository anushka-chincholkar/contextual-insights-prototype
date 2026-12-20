import { beforeEach, describe, expect, it, vi } from "vitest"
import { LABEL_VERSION, putLabel } from "@/lib/server/cache"
import { discoverSite, VISITOR_LIMIT_MESSAGE } from "@/lib/server/discover"
import type { Env } from "@/lib/server/env"
import { kv, resetMemoryStores } from "@/lib/server/kv"
import type { Discovered } from "@/lib/server/sitemap"
import { sitesAddedToday, visitorKey } from "@/lib/server/visitors"
import { quickLabel } from "@/lib/quick-label"

const env: Env = {
  groqApiKey: "test",
  groqModel: "m",
  groqFallbackModel: "",
  dailyCap: 90,
  minSpacingMs: 6500,
  tpmBudget: 6500,
  pageWordLimit: 600,
  maxPagesPerSite: 5,
  visiblePages: 15,
  maxNewSitesPerVisitor: 3,
  liveUpgradesPerSite: 5,
  visitorSalt: "salt",
}
const NOW = Date.UTC(2026, 11, 20, 10)
const ME = visitorKey("1.2.3.4", NOW, "salt")
const site = (host: string, n = 8): Discovered => ({
  urls: Array.from({ length: n }, (_, i) => ({ url: `https://${host}/section-${i % 3}/page-${i}` })),
  source: "sitemap",
  detail: [],
})

let discover: ReturnType<typeof vi.fn<(url: string) => Promise<Discovered>>>
const run = (url: string, visitor = ME) => discoverSite(url, visitor, { now: () => NOW, env, discover })

beforeEach(() => {
  resetMemoryStores()
  discover = vi.fn(async (url: string) => site(new URL(url).hostname))
})

describe("discoverSite", () => {
  it("discovers a new site, stores it and counts it against the visitor", async () => {
    const res = await run("https://news.example/section-0/page-0")
    expect(res.ok && !res.response.isExample && res.response.cached).toBe(false)
    expect(res.ok && !res.response.isExample && res.response.chosen).toHaveLength(5)
    expect(await sitesAddedToday(ME)).toBe(1)
    expect((await kv("sites").get("news.example"))?.data).toBeTruthy()
  })

  it("returns a site already analysed from storage, with its labels, at no cost", async () => {
    await run("https://news.example/")
    const full = { ...quickLabel("https://news.example/section-0/page-0"), label_type: "full" as const, label_version: LABEL_VERSION }
    const stale = { ...quickLabel("https://news.example/section-1/page-1"), label_type: "full" as const, label_version: 1 }
    await putLabel(full)
    await putLabel(stale)
    await putLabel(quickLabel("https://news.example/section-2/page-2"))
    const other = visitorKey("5.6.7.8", NOW, "salt")
    const res = await run("https://www.news.example/section-2/page-2?utm_source=x", other)
    expect(res.ok && !res.response.isExample && res.response.cached).toBe(true)
    expect(res.ok && !res.response.isExample && res.response.labels?.map((l) => l.url)).toEqual([full.url])
    expect(discover).toHaveBeenCalledTimes(1)
    expect(await sitesAddedToday(other)).toBe(0)
  })

  it("hands example domains back to the browser without counting", async () => {
    const res = await run("https://www.homeandhammer.example/kitchens/x")
    expect(res).toMatchObject({ ok: true, response: { isExample: true } })
    expect(discover).not.toHaveBeenCalled()
    expect(await sitesAddedToday(ME)).toBe(0)
  })

  it("refuses the fourth new site in a day, but still reopens analysed ones", async () => {
    for (const host of ["a.example", "b.example", "c.example"]) expect((await run(`https://${host}/`)).ok).toBe(true)
    expect(await run("https://d.example/")).toEqual({ ok: false, code: "visitor_limit", message: VISITOR_LIMIT_MESSAGE })
    expect((await run("https://a.example/")).ok).toBe(true)
    // A new day is a new key, so the allowance comes back.
    const tomorrow = visitorKey("1.2.3.4", NOW + 86_400_000, "salt")
    expect((await run("https://d.example/", tomorrow)).ok).toBe(true)
  })

  it("lets the live demo examples through after the limit, without counting them", async () => {
    for (const host of ["a.example", "b.example", "c.example"]) expect((await run(`https://${host}/`)).ok).toBe(true)
    const res = await run("https://money-wise-demo.netlify.app/")
    expect(res.ok && !res.response.isExample && res.response.cached).toBe(false)
    expect(discover).toHaveBeenCalledTimes(4)
    expect(await sitesAddedToday(ME)).toBe(3)
  })

  it("adds a notice when only the pasted page could be found", async () => {
    discover.mockResolvedValueOnce({ urls: [], source: "pasted", detail: [] })
    const res = await run("https://tiny.example/blog/only-post")
    expect(res.ok && !res.response.isExample && res.response.chosen).toEqual(["https://tiny.example/blog/only-post"])
    expect(res.ok && !res.response.isExample && res.response.notice).toMatch(/analysing the page you pasted/)
  })
})

describe("visitorKey", () => {
  it("is a hash that changes by day and salt and never contains the IP", () => {
    const a = visitorKey("1.2.3.4", NOW, "salt")
    expect(a).toMatch(/^[0-9a-f]{64}$/)
    expect(a).not.toContain("1.2.3.4")
    expect(visitorKey("1.2.3.4", NOW + 86_400_000, "salt")).not.toBe(a)
    expect(visitorKey("1.2.3.4", NOW, "other")).not.toBe(a)
  })
})
