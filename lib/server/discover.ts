import { exampleFor, LIVE_EXAMPLES } from "@/data/examples"
import { MAX_CANDIDATES, selectPages } from "@/lib/discover-select"
import { isCurrentLabel, listSiteLabels } from "@/lib/server/cache"
import { env as readEnv, type Env } from "@/lib/server/env"
import { kv, type KV } from "@/lib/server/kv"
import { discoverUrls, type Discovered } from "@/lib/server/sitemap"
import { countNewSite, sitesAddedToday } from "@/lib/server/visitors"
import { cleanUrl, domainOf } from "@/lib/url"
import type { DiscoverResponse, SiteDiscovery } from "@/lib/types"

/*
 * POST /api/discover, the work (Plan §3.1 step 2 and step 6, §7):
 *   - an example domain is handed back to the browser's scripted replay;
 *   - a site already discovered (by anyone) returns its stored record and current labels,
 *     spending no visitor allowance (F3 "cached on return");
 *   - otherwise the visitor allowance is checked, pages are found and chosen, the record is
 *     written once (a conditional write, so two visitors racing count once) and the visitor's
 *     count goes up by one.
 */
export const VISITOR_LIMIT_MESSAGE = "You’ve analysed 3 sites today. Try one of the examples."
const NOTHING_FOUND = "We couldn't find other pages on your site, so we're analysing the page you pasted."

export type DiscoverDeps = {
  now?: () => number
  env?: Env
  discover?: (url: string) => Promise<Discovered>
  sites?: KV
  visitors?: KV
  labels?: KV
}

export type DiscoverOutcome = { ok: true; response: DiscoverResponse } | { ok: false; code: "visitor_limit"; message: string }

export async function discoverSite(rawUrl: string, visitor: string, deps: DiscoverDeps = {}): Promise<DiscoverOutcome> {
  const now = deps.now ?? Date.now
  const settings = deps.env ?? readEnv()
  const sites = deps.sites ?? kv("sites")
  const visitors = deps.visitors ?? kv("visitors")
  const pasted = cleanUrl(rawUrl)
  const domain = domainOf(pasted)

  if (exampleFor(domain)) return { ok: true, response: { cached: false, isExample: true, domain } }

  const cachedResponse = async (record: SiteDiscovery): Promise<DiscoverOutcome> => {
    // Only current full labels come back: pages with older ones are queued again, and quick
    // labels are made afresh by the browser, so they always follow the newest rules.
    const labels = (await listSiteLabels(domain, deps.labels)).filter((l) => l.label_type === "full" && isCurrentLabel(l))
    return { ok: true, response: { ...record, cached: true, isExample: false, labels } }
  }

  const existing = await sites.get<SiteDiscovery>(domain)
  if (existing) return cachedResponse(existing.data)

  // The live demo sites are examples too: the visitor-limit note points people to them (Brief §8).
  const demo = LIVE_EXAMPLES.some((e) => domainOf(e.startUrl) === domain)
  if (!demo && (await sitesAddedToday(visitor, visitors)) >= settings.maxNewSitesPerVisitor)
    return { ok: false, code: "visitor_limit", message: VISITOR_LIMIT_MESSAGE }

  const found = await (deps.discover ?? discoverUrls)(pasted)
  const picked = selectPages(found.urls, pasted, { full: settings.maxPagesPerSite, visible: settings.visiblePages })
  const onlyPasted = picked.found <= 1 && found.urls.length === 0
  const record: SiteDiscovery = {
    domain,
    ...picked,
    unseenPool: picked.unseenPool.slice(0, MAX_CANDIDATES),
    source: found.source,
    createdAt: now(),
    ...(onlyPasted ? { notice: NOTHING_FOUND } : {}),
  }

  const { modified } = await sites.set(domain, record, { onlyIfNew: true })
  if (!modified) {
    // Someone else discovered this site a moment ago: use theirs and count nothing.
    const theirs = await sites.get<SiteDiscovery>(domain)
    if (theirs) return cachedResponse(theirs.data)
  }
  if (!demo) await countNewSite(visitor, visitors)
  return { ok: true, response: { ...record, cached: false, isExample: false } }
}
