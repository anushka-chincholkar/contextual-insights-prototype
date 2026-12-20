import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { extract } from "@/lib/server/extract"

const article = readFileSync(new URL("./fixtures/article.html", import.meta.url), "utf8")
const url = "https://www.hammer.example/kitchens/best-induction-hobs-2026"

describe("extract", () => {
  it("reads title, description, language and headings", () => {
    const e = extract(article, url)
    expect(e.title).toBe("Best induction hobs 2026: tested and compared | Hammer & Home")
    expect(e.description).toContain("12 induction hobs")
    expect(e.language).toBe("en")
    expect(e.headings).toEqual(["Best induction hobs 2026", "How we tested", "Our top pick"])
  })

  it("keeps the article text and drops navigation", () => {
    const e = extract(article, url)
    expect(e.text).toContain("Induction hobs heat the pan directly")
    expect(e.text).not.toContain("Copyright")
    expect(e.thin).toBe(false)
  })

  it("trims text to the word limit", () => {
    const e = extract(article, url, 20)
    expect(e.text.split(" ")).toHaveLength(20)
    expect(e.wordCount).toBeGreaterThan(150)
  })

  it("lists same-site links only", () => {
    const links = extract(article, url).links.map((l) => l.url)
    expect(links).toContain("https://www.hammer.example/kitchens/")
    expect(links.some((l) => l.includes("other.example"))).toBe(false)
  })

  it("flags a thin, script-only page and reads a non-English lang", () => {
    const e = extract('<html lang="fr-FR"><body><div id="app"></div><script>boot()</script></body></html>', url)
    expect(e.thin).toBe(true)
    expect(e.language).toBe("fr")
    expect(e.text).toBe("")
  })
})

describe("block spacing", () => {
  it("keeps words in neighbouring blocks apart", () => {
    const html = `<html lang="en"><body><main><span>Automotive Insight</span><h1>Solid-State</h1><h2>Negotiate the Cost First</h2><p>Treat the price like a cash purchase.</p><p>Line one<br>Line two</p><ul><li>Alpha</li><li>Beta</li></ul></main></body></html>`
    const { text } = extract(html, "https://x.example/a")
    expect(text).toContain("Cost First Treat the price")
    expect(text).toContain("Line one Line two")
    expect(text).toContain("Alpha Beta")
    expect(text).toContain("Insight Solid-State")
    expect(text).not.toMatch(/FirstTreat|oneLine|AlphaBeta/)
  })
})

