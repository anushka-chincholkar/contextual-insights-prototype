import { describe, expect, it, vi } from "vitest"
import { discoverUrls, parseSitemap, rankChildSitemaps, sitemapsFromRobots } from "@/lib/server/sitemap"
import type { FetchResult } from "@/lib/server/fetch-page"

const ok = (html: string, url = "https://s.example/"): FetchResult => ({ ok: true, url, html, status: 200 })
const missing: FetchResult = { ok: false, kind: "not_found", detail: "404" }

describe("robots.txt", () => {
  it("reads Sitemap lines, case-insensitive, relative ones resolved", () => {
    const text = "User-agent: *\nDisallow: /admin\nSitemap: https://s.example/post-sitemap.xml\nsitemap: /news.xml\n"
    expect(sitemapsFromRobots(text, "https://s.example")).toEqual(["https://s.example/post-sitemap.xml", "https://s.example/news.xml"])
  })
})

describe("parseSitemap", () => {
  it("reads a urlset", () => {
    const xml = `<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
      <url><loc>https://s.example/a</loc></url><url><loc> https://s.example/b </loc><lastmod>2026-01-01</lastmod></url></urlset>`
    expect(parseSitemap(xml)).toEqual({ kind: "urlset", urls: ["https://s.example/a", "https://s.example/b"] })
  })

  it("reads a single-entry urlset", () => {
    expect(parseSitemap("<urlset><url><loc>https://s.example/a</loc></url></urlset>")).toEqual({ kind: "urlset", urls: ["https://s.example/a"] })
  })

  it("reads a sitemap index", () => {
    const xml = "<sitemapindex><sitemap><loc>https://s.example/tag-sitemap.xml</loc></sitemap><sitemap><loc>https://s.example/post-sitemap.xml</loc></sitemap></sitemapindex>"
    expect(parseSitemap(xml)).toEqual({ kind: "index", sitemaps: ["https://s.example/tag-sitemap.xml", "https://s.example/post-sitemap.xml"] })
  })

  it("caps a urlset at 300 entries", () => {
    const xml = `<urlset>${Array.from({ length: 400 }, (_, i) => `<url><loc>https://s.example/p${i}</loc></url>`).join("")}</urlset>`
    const parsed = parseSitemap(xml)
    expect(parsed?.kind === "urlset" && parsed.urls.length).toBe(300)
  })

  it("rejects malformed XML and other documents", () => {
    expect(parseSitemap("<urlset><url><loc>x</url>")).toBeNull()
    expect(parseSitemap("<rss><channel></channel></rss>")).toBeNull()
  })

  it("ranks post sitemaps before tag sitemaps", () => {
    expect(rankChildSitemaps(["/tag-sitemap.xml", "/page-sitemap.xml", "/post-sitemap.xml"])).toEqual([
      "/post-sitemap.xml",
      "/page-sitemap.xml",
      "/tag-sitemap.xml",
    ])
  })
})

describe("discoverUrls", () => {
  it("follows robots.txt to a sitemap index, then the post sitemap", async () => {
    const files: Record<string, FetchResult> = {
      "https://s.example/robots.txt": ok("Sitemap: https://s.example/sitemap_index.xml"),
      "https://s.example/sitemap_index.xml": ok(
        "<sitemapindex><sitemap><loc>https://s.example/tag-sitemap.xml</loc></sitemap><sitemap><loc>https://s.example/post-sitemap.xml</loc></sitemap></sitemapindex>"
      ),
      "https://s.example/post-sitemap.xml": ok("<urlset><url><loc>https://s.example/a</loc></url></urlset>"),
      "https://s.example/tag-sitemap.xml": ok("<urlset><url><loc>https://s.example/tag/x</loc></url></urlset>"),
    }
    const fetch = vi.fn(async (url: string) => files[url] ?? missing)
    const res = await discoverUrls("https://s.example/a", { fetch })
    expect(res.source).toBe("sitemap")
    expect(res.urls.map((u) => u.url)).toEqual(["https://s.example/a", "https://s.example/tag/x"])
    expect(fetch.mock.calls[2][0]).toBe("https://s.example/post-sitemap.xml")
  })

  it("falls back to /sitemap.xml, then to homepage links with their anchor text", async () => {
    const home = `<html><body><main><p>Hello</p><a href="/reviews/one">Review one</a><a href="https://s.example/guides/two">Two</a></main></body></html>`
    const fetch = vi.fn(async (url: string, _t: number, accept: string) =>
      url === "https://s.example/" && accept === "html" ? ok(home) : missing
    )
    const res = await discoverUrls("https://s.example/guides/two", { fetch })
    expect(fetch.mock.calls.map((c) => c[0]).slice(0, 2)).toEqual(["https://s.example/robots.txt", "https://s.example/sitemap.xml"])
    expect(res.source).toBe("links")
    expect(res.urls).toContainEqual({ url: "https://s.example/reviews/one", title: "Review one" })
  })

  it("reports nothing found when no source works", async () => {
    const res = await discoverUrls("https://s.example/a", { fetch: async () => missing })
    expect(res).toMatchObject({ urls: [], source: "pasted" })
  })
})
