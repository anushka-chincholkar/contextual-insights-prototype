import { XMLParser, XMLValidator } from "fast-xml-parser"
import { extract } from "@/lib/server/extract"
import { fetchPage, type FetchResult } from "@/lib/server/fetch-page"
import type { FoundUrl } from "@/lib/discover-select"
import { cleanUrl } from "@/lib/url"

/*
 * Finding a site's pages (PRD F3, Plan §6 sitemap.ts and §3.3). In order, each with its own
 * time limit inside discovery's 8.5 s:
 *   1. robots.txt (1.5 s) for Sitemap: lines, else /sitemap.xml;
 *   2. the sitemap (3 s in all), following one level of sitemap index and preferring post or
 *      article sitemaps, capped at 300 entries;
 *   3. if that gives nothing, the homepage's links (3 s), with their anchor text as titles.
 */
export const MAX_SITEMAP_URLS = 300
const ROBOTS_MS = 1500
const SITEMAP_MS = 3000
const HOMEPAGE_MS = 3000

type Fetcher = (url: string, timeoutMs: number, accept: "html" | "xml" | "text") => Promise<FetchResult>
const defaultFetcher: Fetcher = (url, timeoutMs, accept) => fetchPage(url, timeoutMs, { accept })

export function sitemapsFromRobots(text: string, origin: string): string[] {
  const out: string[] = []
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*sitemap\s*:\s*(\S+)/i)
    if (!m) continue
    try {
      out.push(new URL(m[1], origin).toString())
    } catch {
      // ignore a malformed line
    }
  }
  return [...new Set(out)].slice(0, 5)
}

export type ParsedSitemap = { kind: "index"; sitemaps: string[] } | { kind: "urlset"; urls: string[] }

const parser = new XMLParser({ ignoreAttributes: true, removeNSPrefix: true, parseTagValue: false, trimValues: true })
const asArray = <T>(v: T | T[] | undefined): T[] => (v === undefined ? [] : Array.isArray(v) ? v : [v])

/** null when the file isn't a well-formed sitemap or sitemap index. */
export function parseSitemap(xml: string): ParsedSitemap | null {
  if (XMLValidator.validate(xml) !== true) return null
  let doc: Record<string, unknown>
  try {
    doc = parser.parse(xml) as Record<string, unknown>
  } catch {
    return null
  }
  const locs = (items: unknown) =>
    asArray(items as { loc?: unknown } | { loc?: unknown }[])
      .map((i) => (typeof i?.loc === "string" ? i.loc.trim() : ""))
      .filter(Boolean)
  const index = doc.sitemapindex as { sitemap?: unknown } | undefined
  if (index) return { kind: "index", sitemaps: locs(index.sitemap) }
  const urlset = doc.urlset as { url?: unknown } | undefined
  if (urlset) return { kind: "urlset", urls: locs(urlset.url).slice(0, MAX_SITEMAP_URLS) }
  return null
}

/** Post and article sitemaps first; tag, category and author sitemaps last. */
export function rankChildSitemaps(urls: string[]): string[] {
  const score = (u: string) =>
    /post|article|news|blog|stor(y|ies)|guide|review/i.test(u) ? 0 : /tag|categor|author|image|video|product/i.test(u) ? 2 : 1
  return [...urls].sort((a, b) => score(a) - score(b))
}

export type Discovered = { urls: FoundUrl[]; source: "sitemap" | "links" | "pasted"; detail: string[] }

export async function discoverUrls(
  pastedUrl: string,
  deps: { fetch?: Fetcher; now?: () => number } = {}
): Promise<Discovered> {
  const get = deps.fetch ?? defaultFetcher
  const now = deps.now ?? Date.now
  const origin = new URL(pastedUrl).origin
  const detail: string[] = []

  // 1. robots.txt
  let sitemaps = [`${origin}/sitemap.xml`]
  const robots = await get(`${origin}/robots.txt`, ROBOTS_MS, "text")
  if (robots.ok) {
    const listed = sitemapsFromRobots(robots.html, origin)
    if (listed.length > 0) sitemaps = listed
    detail.push(`robots.txt: ${listed.length} sitemap(s)`)
  } else detail.push(`robots.txt: ${robots.kind}`)

  // 2. sitemaps, one index level deep, within SITEMAP_MS overall
  const stop = now() + SITEMAP_MS
  const left = () => stop - now()
  const urls: string[] = []
  const queue = [...sitemaps]
  let followedIndex = false
  while (queue.length > 0 && urls.length < MAX_SITEMAP_URLS && left() > 200) {
    const next = queue.shift()!
    const res = await get(next, left(), "xml")
    if (!res.ok) {
      detail.push(`${new URL(next).pathname}: ${res.kind}`)
      continue
    }
    const parsed = parseSitemap(res.html)
    if (!parsed) {
      detail.push(`${new URL(next).pathname}: not a sitemap`)
      continue
    }
    if (parsed.kind === "index") {
      if (!followedIndex) queue.unshift(...rankChildSitemaps(parsed.sitemaps).slice(0, 4))
      followedIndex = true
      continue
    }
    urls.push(...parsed.urls.slice(0, MAX_SITEMAP_URLS - urls.length))
  }
  if (urls.length > 0) return { urls: urls.map((url) => ({ url })), source: "sitemap", detail }

  // 3. homepage links (or, if the homepage can't be read, the pasted page's own links)
  const pages = cleanUrl(pastedUrl) === cleanUrl(origin) ? [`${origin}/`] : [`${origin}/`, pastedUrl]
  for (const page of pages) {
    const res = await get(page, HOMEPAGE_MS, "html")
    if (!res.ok) {
      detail.push(`links from ${new URL(page).pathname}: ${res.kind}`)
      continue
    }
    const links = extract(res.html, res.url).links
    if (links.length > 0) return { urls: links.map((l) => ({ url: l.url, title: l.text })), source: "links", detail }
  }
  return { urls: [], source: "pasted", detail }
}
