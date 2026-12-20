"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { TopBar } from "@/components/shell/TopBar"
import { SubTabs } from "@/components/shell/SubTabs"
import { PageContent, CardGrid } from "@/components/shell/PageContent"
import { Button } from "@/components/ui/button"
import { KpiTile } from "@/components/common/KpiTile"
import { NoticeBanner } from "@/components/common/NoticeBanner"
import { TopicsCard } from "@/components/insights/TopicsCard"
import { DealsCard } from "@/components/insights/DealsCard"
import { PagesTable } from "@/components/insights/PagesTable"
import { PageDetailPanel } from "@/components/insights/PageDetailPanel"
import { useStore } from "@/lib/store"
import { cn } from "@/lib/utils"
import { cleanUrl } from "@/lib/url"
import { labelledPages, overviewStats } from "@/lib/site-stats"
import type { SiteRecord } from "@/lib/types"

/*
 * Screen 2: Site overview, Overview tab (Brief §7, PRD F1 to F3). From 1,280px the side panel sits
 * beside the content, which narrows: KPIs two per row, topics full width, the deal card hidden.
 * Narrower, the panel slides over the content, so the layout stays as it is.
 */
type Props = { site: SiteRecord; pageUrl: string | null; section: string | null }

function hrefFor(domain: string, page: string | null, section: string | null) {
  const q = new URLSearchParams({ site: domain })
  if (section) q.set("section", section)
  if (page) q.set("page", page)
  return `/insights?${q.toString()}`
}

export function OverviewScreen({ site, pageUrl, section }: Props) {
  const router = useRouter()
  const stats = overviewStats(site)
  // After the 45 s handover the crawl carries on in the background (Plan D25).
  const stillLabelling = useStore((s) =>
    s.crawl?.phase === "background" && s.crawl.domain === site.domain
      ? s.crawl.pages.filter((p) => p.state === "queued" || p.state === "analysing").length
      : 0
  )
  const pages = labelledPages(site)
  // Stored URLs are cleaned (no trailing slash, no tracking), so a hand-typed link is too.
  const wanted = React.useMemo(() => {
    if (!pageUrl) return null
    try {
      return cleanUrl(pageUrl)
    } catch {
      return pageUrl
    }
  }, [pageUrl])
  const selected = wanted ? pages.find((p) => p.url === wanted) ?? null : null
  const open = selected !== null
  const rowRefs = React.useRef(new Map<string, HTMLButtonElement>())

  const select = (url: string) => router.replace(hrefFor(site.domain, url, section), { scroll: false })
  const close = React.useCallback(() => {
    const last = pageUrl
    router.replace(hrefFor(site.domain, null, section), { scroll: false })
    if (last) requestAnimationFrame(() => rowRefs.current.get(last)?.focus())
  }, [router, site.domain, section, pageUrl])

  return (
    <>
      <TopBar
        title={site.domain}
        titleIsSite
        aside={<SubTabs domain={site.domain} />}
        actions={
          <Button asChild variant="link" className="text-body-sm max-md:hidden">
            <Link href="/insights?new=1">Analyse another site</Link>
          </Button>
        }
      />
      <div className="flex min-w-0 flex-1">
        <PageContent className={cn("min-w-0", open && "xl:max-w-none")}>
          <CardGrid>
            {stillLabelling > 0 && (
              <NoticeBanner variant="info" className="col-span-12">
                Still labelling {stillLabelling} {stillLabelling === 1 ? "page" : "pages"}. Their rows update here when they finish.
              </NoticeBanner>
            )}
            {site.notice && (
              <NoticeBanner variant={site.noticeVariant ?? "info"} className="col-span-12">
                {site.notice}
              </NoticeBanner>
            )}
            {stats.outOfPilot && (
              <NoticeBanner variant="info" className="col-span-12">
                This site is outside the pilot categories, so no deals apply.
              </NoticeBanner>
            )}
            <div className={cn("col-span-12 grid gap-4", open ? "grid-cols-2 lg:grid-cols-4 xl:grid-cols-2" : "grid-cols-2 lg:grid-cols-4")}>
              <KpiTile label="Pages labelled" value={stats.total} sub={`${stats.full} fully analysed, ${stats.quick} quick`} />
              <KpiTile label="High-confidence labels" value={`${stats.highConfidencePct}%`} sub="of fully analysed pages" />
              <KpiTile
                label="Deal categories"
                value={stats.deals.length}
                sub={stats.deals.length ? stats.deals.map((d) => d.deal.shortName).join(", ") : "None yet"}
              />
              <KpiTile
                label="Estimated ID-less uplift"
                simulated
                value={
                  site.estimatedUplift.low === site.estimatedUplift.high
                    ? `+${site.estimatedUplift.low}%`
                    : `+${site.estimatedUplift.low} to ${site.estimatedUplift.high}%`
                }
                sub="for readers without an ID"
              />
            </div>

            <TopicsCard topics={stats.topics} className={open ? "lg:col-span-8 xl:col-span-12" : "lg:col-span-8"} />
            <DealsCard deals={stats.deals} className={open ? "xl:hidden" : undefined} />

            <PagesTable
              pages={pages}
              selectedUrl={selected?.url ?? null}
              section={section}
              clearSectionHref={hrefFor(site.domain, selected?.url ?? null, null)}
              onSelect={select}
              rowRefs={rowRefs}
            />
          </CardGrid>
        </PageContent>
        {selected && <PageDetailPanel key={selected.url} site={site} page={selected} onClose={close} />}
      </div>
    </>
  )
}
