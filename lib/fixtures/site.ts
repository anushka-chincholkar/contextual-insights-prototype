import type { ExampleSite } from "@/data/examples"
import { pathOf } from "@/lib/url"
import type { Label, PageRecord, PoolPage, SiteRecord } from "@/lib/types"

export function pageFromLabel(label: Label): PageRecord {
  return {
    url: label.url,
    path: pathOf(label.url),
    section: label.section,
    title: label.title,
    state: label.label_type === "full" ? "full" : "quick",
    label,
  }
}

/** The crawl's starting rows: the 5 chosen pages first, then the quick-labelled ones, all queued. */
export function queuedPages(example: ExampleSite): PageRecord[] {
  return [...example.full, ...example.quick].map((label) => ({
    url: label.url,
    path: pathOf(label.url),
    section: label.section,
    title: label.title,
    state: "queued" as const,
  }))
}

/** The finished site record for an example once its scripted crawl completes. */
export function siteFromExample(example: ExampleSite): SiteRecord {
  const unseenPool: PoolPage[] = example.pool.map(({ quick, full }) => ({
    url: quick.url,
    path: pathOf(quick.url),
    title: quick.title,
    quick,
    full,
  }))
  return {
    domain: example.domain,
    isExample: true,
    found: example.found,
    chosen: example.full.map((l) => l.url),
    pages: [...example.full, ...example.quick].map(pageFromLabel),
    unseenPool,
    estimatedUplift: example.estimatedUplift,
    analysedAt: Date.now(),
  }
}
