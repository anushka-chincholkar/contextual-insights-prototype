import { titleFromSlug } from "@/lib/quick-label"
import { cleanUrl, domainOf, pathOf, sectionOf } from "@/lib/url"
import type { DiscoveredPage } from "@/lib/types"

/*
 * Choosing pages after discovery (Plan §3.1 step 2, D8). Pure, so the server route and the
 * tests share it. Order matters: discovery order is the site's own (sitemap or homepage).
 *   - keep same-site article pages (www-insensitive); drop tags, categories, feeds, account
 *     and checkout pages, assets, pagination and site furniture such as /about;
 *   - choose up to 5 for full analysis: the pasted page if it's an article, then one per
 *     section in turn, so sections are spread; the homepage fills in when articles run short;
 *   - show up to 15; hold the rest back as the unseen pool (when 15 or fewer are found, hold
 *     back up to 3, as long as 6 or more exist).
 */
export const MAX_CANDIDATES = 30

const SKIP_SEGMENT =
  /^(tags?|category|categories|author|authors|feed|rss|atom|login|log-in|signin|sign-in|signup|sign-up|register|account|my-account|profile|cart|basket|checkout|search|wp-admin|wp-json|wp-content|wp-includes|cdn-cgi|static|assets|amp)$/i
const FURNITURE = /^(about|about-us|contact|contact-us|privacy|privacy-policy|terms|terms-and-conditions|cookies|cookie-policy|accessibility|sitemap|newsletter|subscribe|advertise|careers|jobs)$/i
const ASSET = /\.(jpe?g|png|gif|svg|webp|avif|ico|pdf|css|m?js|json|xml|txt|zip|gz|mp4|mp3|webm|woff2?|ttf|eot)$/i
const PAGING_PARAMS = /^(page|paged|p|s|q|query|search|sort|filter)$/i

export function isArticleUrl(input: string): boolean {
  let url: URL
  try {
    url = new URL(input)
  } catch {
    return false
  }
  const segments = url.pathname.split("/").filter(Boolean).map((s) => decodeURIComponent(s))
  if (segments.length === 0) return false
  if (ASSET.test(url.pathname)) return false
  if (segments.some((s) => SKIP_SEGMENT.test(s))) return false
  if (segments.length === 1 && FURNITURE.test(segments[0])) return false
  // Pagination: /page/2, /news/3
  if (/^\d+$/.test(segments.at(-1)!) && (segments.length === 1 || segments.at(-2) === "page")) return false
  if ([...url.searchParams.keys()].some((k) => PAGING_PARAMS.test(k))) return false
  return true
}

export type FoundUrl = { url: string; title?: string }
export type Selection = { found: number; visible: DiscoveredPage[]; chosen: string[]; unseenPool: DiscoveredPage[] }

type Options = { full?: number; visible?: number; holdBack?: number }

/*
 * Link text makes a good title only when it names the page: "Read full review →" or "9.1/10"
 * don't, so those fall back to the address ("Honda civic hybrid").
 */
const GENERIC_LINK = /^(read|view|see|learn|find out|continue|more|click|go|open|details|full review|read more|read full|read the|watch|shop|buy now|here)\b/i

export function usefulTitle(text: string | undefined): string | null {
  const t = text?.replace(/\s+/g, " ").replace(/[→›»>]+\s*$/, "").trim() ?? ""
  if (t.length < 6) return null
  if (GENERIC_LINK.test(t)) return null
  if ((t.match(/[a-z]/gi) ?? []).length < t.length / 2) return null // mostly digits or symbols, like a rating
  if (t.split(" ").length < 2) return null
  return t.slice(0, 140)
}

function page(url: string, title?: string): DiscoveredPage {
  const path = pathOf(url)
  return { url, path, section: sectionOf(path), title: title ?? titleFromSlug(url) }
}

/** One from each section in turn, sections in order of first appearance. */
function spread(urls: string[], first?: string): string[] {
  const sections = new Map<string, string[]>()
  const order = first ? [first, ...urls.filter((u) => u !== first)] : urls
  for (const u of order) {
    const key = sectionOf(pathOf(u))
    sections.set(key, [...(sections.get(key) ?? []), u])
  }
  const queues = [...sections.values()]
  const out: string[] = []
  while (queues.some((q) => q.length > 0)) for (const q of queues) if (q.length > 0) out.push(q.shift()!)
  return out
}

export function selectPages(found: FoundUrl[], pastedUrl: string, options: Options = {}): Selection {
  const full = options.full ?? 5
  const visibleMax = options.visible ?? 15
  const holdBack = options.holdBack ?? 3
  const site = domainOf(pastedUrl)
  const pasted = cleanUrl(pastedUrl)
  const homepage = cleanUrl(new URL(pasted).origin)

  const titles = new Map<string, string>()
  const seen = new Set<string>()
  const articles: string[] = []
  for (const item of [{ url: pasted }, ...found]) {
    let url: string
    try {
      url = cleanUrl(item.url)
      if (domainOf(url) !== site) continue
    } catch {
      continue
    }
    // Several links may point at one page: keep the first whose text names it.
    const title = usefulTitle(item.title)
    if (title && !titles.has(url)) titles.set(url, title)
    if (seen.has(url)) continue
    seen.add(url)
    if (isArticleUrl(url)) articles.push(url)
  }
  const total = articles.length
  const capped = articles.slice(0, MAX_CANDIDATES)

  const pastedIsArticle = isArticleUrl(pasted)
  const ordered = spread(capped, pastedIsArticle ? pasted : undefined)
  const chosen = ordered.slice(0, full)
  let rest = ordered.slice(full)
  // The homepage fills in when there are too few articles (and always when it was pasted alone).
  // When nothing was found at all, the homepage likely couldn't be read either: skip it.
  const useHomepage = chosen.length < full && (found.length > 0 || !pastedIsArticle)
  if (useHomepage) chosen.push(homepage)

  let pool: string[] = []
  if (total > visibleMax) {
    const room = Math.max(0, visibleMax - chosen.length)
    pool = rest.slice(room)
    rest = rest.slice(0, room)
  } else if (total >= full + 1) {
    const hold = Math.min(holdBack, rest.length)
    pool = rest.slice(rest.length - hold)
    rest = rest.slice(0, rest.length - hold)
  }

  const toPage = (u: string) => page(u, u === homepage ? titles.get(u) || "Home page" : titles.get(u))
  return {
    found: total + (useHomepage ? 1 : 0),
    visible: [...chosen, ...rest].map(toPage),
    chosen,
    unseenPool: pool.slice(0, MAX_CANDIDATES).map(toPage),
  }
}
