"use client"

import * as React from "react"
import { use } from "react"
import { browser } from "react-dom"
import { useRouter, useSearchParams } from "next/navigation"
import { AddScreen } from "@/components/insights/AddScreen"
import { OverviewScreen } from "@/components/insights/OverviewScreen"
import { useStore } from "@/lib/store"

/*
 * /insights routing (Brief §7 navigation map):
 * - ?site=<domain> with a labelled site: screen 2, the overview (with ?page= for the side panel).
 * - otherwise screen 1; with no ?new=1 and a current site, it opens that site's overview.
 */
export function InsightsScreen() {
  use(browser("The analysed site is kept in this browser's localStorage."))
  const router = useRouter()
  const params = useSearchParams()
  const siteParam = params.get("site")
  const wantsNew = params.get("new") === "1"

  const sites = useStore((s) => s.sites)
  const currentSite = useStore((s) => s.currentSite)
  const crawl = useStore((s) => s.crawl)
  const crawling = crawl !== null && (crawl.phase === "finding" || crawl.phase === "labelling")
  const site = siteParam ? sites[siteParam] : undefined
  const selectSite = useStore((s) => s.selectSite)
  React.useEffect(() => {
    if (site) selectSite(site.domain)
  }, [site, selectSite])

  const redirectTo =
    siteParam && !site
      ? "/insights?new=1"
      : !siteParam && !wantsNew && !crawling && currentSite && sites[currentSite]
        ? `/insights?site=${encodeURIComponent(currentSite)}`
        : null

  React.useEffect(() => {
    if (redirectTo) router.replace(redirectTo)
  }, [redirectTo, router])

  if (redirectTo) return null
  if (site) return <OverviewScreen site={site} pageUrl={params.get("page")} section={params.get("section")} />
  return <AddScreen />
}
