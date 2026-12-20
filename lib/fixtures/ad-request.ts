import { runTrace } from "@/lib/trace"
import { cleanUrl, domainOf, isWebAddress, INVALID_URL_MESSAGE } from "@/lib/url"
import type { PoolPage, SiteRecord, TraceResult } from "@/lib/types"

/*
 * Ad requests for the example sites (Plan D14): they never reach the server, so the same trace
 * code runs in the browser, timed with performance.now(), over the example's read-only labels.
 * A page from the unseen pool misses and gets its precomputed quick label.
 */
export type AdRequestOutcome = { ok: true; result: TraceResult; pool?: PoolPage } | { ok: false; message: string }

export function checkAddress(site: SiteRecord, input: string): string | null {
  if (!isWebAddress(input)) return INVALID_URL_MESSAGE
  if (domainOf(input) !== site.domain) return `Paste a page from ${site.domain}`
  return null
}

export async function runAdRequest(site: SiteRecord, input: string): Promise<AdRequestOutcome> {
  const invalid = checkAddress(site, input)
  if (invalid) return { ok: false, message: invalid }

  const url = cleanUrl(input)
  const page = site.pages.find((p) => p.url === url && p.label)
  const pool = site.unseenPool.find((p) => p.url === url)
  if (!page && !pool)
    return { ok: false, message: "This example only includes the pages on its Overview tab. Pick one of those, or use a shortcut below." }

  const result = await runTrace(input, site.domain, {
    lookup: () => (page?.label ? { found: true, label: page.label, source: "example" } : { found: false, quick: pool!.quick }),
  })
  return { ok: true, result, pool: result.cache === "miss" ? pool : undefined }
}
