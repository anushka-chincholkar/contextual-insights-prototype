import { describe, expect, it } from "vitest"
import { isArticleUrl, selectPages } from "@/lib/discover-select"

const SITE = "https://www.motor.example"
const u = (path: string) => `${SITE}${path}`

describe("isArticleUrl", () => {
  it.each([
    "/buying-guides/hybrid-vs-ev-guide",
    "/reviews/honda-civic-hybrid",
    "/2026/05/best-electric-suvs",
    "/insights/why-physical-buttons-are-returning",
  ])("keeps %s", (path) => expect(isArticleUrl(u(path))).toBe(true))

  it.each([
    "/",
    "/tag/ev",
    "/category/reviews",
    "/author/sam",
    "/feed",
    "/login",
    "/cart",
    "/my-account/orders",
    "/page/2",
    "/reviews/page/3",
    "/images/car.jpg",
    "/sitemap.xml",
    "/about",
    "/privacy-policy",
    "/reviews?page=2",
    "/search?q=ev",
  ])("drops %s", (path) => expect(isArticleUrl(u(path))).toBe(false))
})

describe("selectPages", () => {
  const found = [
    "/buying-guides/a",
    "/buying-guides/b",
    "/buying-guides/c",
    "/reviews/d",
    "/reviews/e",
    "/insights/f",
    "/insights/g",
    "/tag/ev",
    "https://other.example/buying-guides/x",
  ].map((p) => ({ url: p.startsWith("http") ? p : u(p) }))

  it("puts the pasted article first, then spreads across sections", () => {
    const s = selectPages(found, u("/insights/g"))
    expect(s.chosen).toEqual([u("/insights/g"), u("/buying-guides/a"), u("/reviews/d"), u("/insights/f"), u("/buying-guides/b")])
  })

  it("keeps only same-site article pages, www-insensitive, and counts them", () => {
    const s = selectPages([...found, { url: "https://motor.example/reviews/h" }], u("/"))
    expect(s.found).toBe(8)
    expect(s.visible.every((p) => p.url.startsWith(SITE))).toBe(true)
    expect(s.visible.some((p) => p.url.includes("other.example") || p.url.includes("/tag/"))).toBe(false)
  })

  it("counts a duplicate URL once (tracking parameters, trailing slash)", () => {
    const s = selectPages(
      [{ url: u("/reviews/d") }, { url: u("/reviews/d/") }, { url: u("/reviews/d?utm_source=x") }, { url: u("/reviews/e") }],
      u("/reviews/d?utm_medium=y")
    )
    expect(s.visible.filter((p) => p.path === "/reviews/d")).toHaveLength(1)
    expect(s.chosen.filter((c) => c === u("/reviews/d"))).toHaveLength(1)
  })

  it("holds some pages back for the unseen pool when 15 or fewer are found", () => {
    const s = selectPages(found, u("/"))
    expect(s.chosen).toHaveLength(5)
    expect(s.unseenPool).toHaveLength(2)
    expect(s.visible).toHaveLength(5)
    const all = [...s.visible.map((p) => p.url), ...s.unseenPool.map((p) => p.url)]
    expect(new Set(all).size).toBe(all.length)
  })

  it("shows at most 15 and pools the rest when many are found", () => {
    const many = Array.from({ length: 40 }, (_, i) => ({ url: u(`/news/story-${i}`) }))
    const s = selectPages(many, u("/"))
    expect(s.found).toBe(40)
    expect(s.visible).toHaveLength(15)
    expect(s.chosen).toHaveLength(5)
    expect(s.unseenPool).toHaveLength(15) // 30 candidates kept, 15 shown
  })

  it("uses the homepage to fill in a tiny site, with no pool", () => {
    const s = selectPages([{ url: u("/reviews/d") }, { url: u("/reviews/e") }], u("/"))
    expect(s.chosen).toEqual([u("/reviews/d"), u("/reviews/e"), SITE])
    expect(s.unseenPool).toHaveLength(0)
    expect(s.visible.find((p) => p.url === SITE)?.title).toBe("Home page")
  })

  it("analyses only the pasted article when nothing else was found", () => {
    const s = selectPages([], u("/reviews/d"))
    expect(s.chosen).toEqual([u("/reviews/d")])
    expect(s.found).toBe(1)
  })

  it("uses anchor text as the title when there is one", () => {
    const s = selectPages([{ url: u("/reviews/d"), title: "  Honda Civic Hybrid review  " }], u("/"))
    expect(s.visible.find((p) => p.path === "/reviews/d")?.title).toBe("Honda Civic Hybrid review")
  })
})

describe("link text as titles", () => {
  it("keeps link text that names the page and drops calls to action and ratings", () => {
    const s = selectPages(
      [
        { url: u("/reviews/honda-civic-hybrid"), title: "9.2/10" },
        { url: u("/reviews/honda-civic-hybrid"), title: "Honda Civic Hybrid review" },
        { url: u("/reviews/porsche-911-carrera-gts"), title: "Read Full Review →" },
        { url: u("/reviews/bmw-m3"), title: "More" },
      ],
      u("/")
    )
    const title = (path: string) => s.visible.find((p) => p.path === path)?.title
    expect(title("/reviews/honda-civic-hybrid")).toBe("Honda Civic Hybrid review")
    expect(title("/reviews/porsche-911-carrera-gts")).toBe("Porsche 911 carrera gts")
    expect(title("/reviews/bmw-m3")).toBe("Bmw m3")
  })
})
