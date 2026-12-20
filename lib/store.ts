"use client"

import * as React from "react"
import { create } from "zustand"
import { persist, createJSONStorage } from "zustand/middleware"
import { exampleFor } from "@/data/examples"
import { pageFromLabel } from "@/lib/fixtures/site"
import { estimateUpliftRange } from "@/lib/price"
import type { DiscoveredPage, Label, PageRecord, SiteRecord, TraceResult } from "@/lib/types"

/*
 * Client state (Plan §8), persisted to localStorage. Screens that read it render only in the
 * browser (use(browser()) inside Suspense), so the persisted state never mismatches server HTML.
 */

/**
 * finding → labelling → done. After 45 s a crawl that's still labelling hands the overview
 * over and carries on as "background", updating the site's rows in place (Plan D25).
 */
export type CrawlPhase = "finding" | "labelling" | "background" | "done" | "failed"

export type Crawl = {
  domain: string
  isExample: boolean
  startUrl: string
  phase: CrawlPhase
  found: number | null
  /** URLs sent for full analysis (at most 5). */
  chosen: string[]
  pages: PageRecord[]
  startedAt: number
  /** Set with phase "failed": the message shown on screen 1. */
  error?: string
  /** The visitor limit is an info banner, not an error (Brief §7 screen 1 states). */
  errorKind?: "visitor_limit"
  /** Discovered pages held back for "A page we haven't seen" (Plan D8). */
  unseenPool?: DiscoveredPage[]
  /** Banners collected while labelling, shown on the overview. */
  notices?: { text: string; variant: "info" | "warning" }[]
  /** Screen 1 has already opened the overview for this crawl. */
  navigated?: boolean
}

export type Upgrade = {
  domain: string
  url: string
  /** blocked: no full analysis this time (allowance used, unreadable, failed); see message. */
  status: "pending" | "done" | "blocked"
  queuedAt: number
  doneAt?: number
  message?: string
}

export const MAX_RECENT = 8

type State = {
  currentSite: string | null
  sites: Record<string, SiteRecord>
  crawl: Crawl | null
  recent: Record<string, TraceResult[]>
  upgrades: Record<string, Upgrade>
}

type Actions = {
  /** The site the reader is looking at; Reports follows it. */
  selectSite: (domain: string) => void
  startCrawl: (crawl: Crawl) => void
  patchCrawl: (patch: Partial<Crawl>) => void
  patchCrawlPage: (url: string, patch: Partial<PageRecord>) => void
  finishCrawl: (site: SiteRecord) => void
  /** 45 s handover: show the overview now, keep labelling in the background (Plan D25). */
  handoverCrawl: (site: SiteRecord) => void
  clearCrawl: () => void
  patchSite: (domain: string, patch: Partial<SiteRecord>) => void
  patchSitePage: (domain: string, url: string, patch: Partial<PageRecord>) => void
  addRecent: (result: TraceResult) => void
  queueUpgrade: (domain: string, url: string) => void
  /** The full label landed: from the classifier, or an example's precomputed one when omitted. */
  completeUpgrade: (domain: string, url: string, label?: Label) => void
  blockUpgrade: (url: string, message: string) => void
}

export const useStore = create<State & Actions>()(
  persist(
    (set) => ({
      currentSite: null,
      sites: {},
      crawl: null,
      recent: {},
      upgrades: {},

      startCrawl: (crawl) => set({ crawl }),
      patchCrawl: (patch) => set((s) => (s.crawl ? { crawl: { ...s.crawl, ...patch } } : s)),
      patchCrawlPage: (url, patch) =>
        set((s) =>
          s.crawl
            ? { crawl: { ...s.crawl, pages: s.crawl.pages.map((p) => (p.url === url ? { ...p, ...patch } : p)) } }
            : s
        ),
      selectSite: (domain) => set((s) => (s.sites[domain] && s.currentSite !== domain ? { currentSite: domain } : s)),
      finishCrawl: (site) =>
        set((s) => ({
          sites: { ...s.sites, [site.domain]: site },
          currentSite: site.domain,
          crawl: s.crawl ? { ...s.crawl, phase: "done" } : null,
          // A fresh crawl starts the live view and upgrades afresh for that site.
          recent: { ...s.recent, [site.domain]: [] },
          upgrades: Object.fromEntries(Object.entries(s.upgrades).filter(([, u]) => u.domain !== site.domain)),
        })),
      handoverCrawl: (site) =>
        set((s) => ({
          sites: { ...s.sites, [site.domain]: site },
          currentSite: site.domain,
          crawl: s.crawl ? { ...s.crawl, phase: "background" } : null,
          recent: { ...s.recent, [site.domain]: [] },
          upgrades: Object.fromEntries(Object.entries(s.upgrades).filter(([, u]) => u.domain !== site.domain)),
        })),
      clearCrawl: () => set({ crawl: null }),
      patchSite: (domain, patch) =>
        set((s) => (s.sites[domain] ? { sites: { ...s.sites, [domain]: { ...s.sites[domain], ...patch } } } : s)),
      patchSitePage: (domain, url, patch) =>
        set((s) => {
          const site = s.sites[domain]
          if (!site) return s
          return {
            sites: { ...s.sites, [domain]: { ...site, pages: site.pages.map((p) => (p.url === url ? { ...p, ...patch } : p)) } },
          }
        }),

      addRecent: (result) =>
        set((s) => ({
          recent: {
            ...s.recent,
            [result.domain]: [result, ...(s.recent[result.domain] ?? []).filter((r) => r.id !== result.id)].slice(0, MAX_RECENT),
          },
        })),

      queueUpgrade: (domain, url) =>
        set((s) => ({ upgrades: { ...s.upgrades, [url]: { domain, url, status: "pending", queuedAt: Date.now() } } })),
      completeUpgrade: (domain, url, label) =>
        set((s) => {
          const site = s.sites[domain]
          const upgrade = s.upgrades[url]
          const full = label ?? site?.unseenPool.find((p) => p.url === url)?.full
          if (!site || !full || !upgrade) return s
          // The page's row turns full in place; a page we hadn't listed joins the table.
          const known = site.pages.some((p) => p.url === url)
          const pages = known
            ? site.pages.map((p) => (p.url === url ? { ...p, state: "full" as const, label: full } : p))
            : [...site.pages, pageFromLabel(full)]
          return {
            sites: {
              ...s.sites,
              [domain]: {
                ...site,
                pages,
                unseenPool: site.unseenPool.filter((p) => p.url !== url),
                estimatedUplift: estimateUpliftRange(pages.flatMap((p) => (p.label ? [p.label] : []))),
              },
            },
            upgrades: { ...s.upgrades, [url]: { ...upgrade, status: "done", doneAt: Date.now() } },
          }
        }),
      blockUpgrade: (url, message) =>
        set((s) =>
          s.upgrades[url] ? { upgrades: { ...s.upgrades, [url]: { ...s.upgrades[url], status: "blocked", message } } } : s
        ),
    }),
    {
      name: "contextual-insights-v1",
      storage: createJSONStorage(() => localStorage),
      version: 2,
      // v2: the finance and car examples became live demo sites; forget their old fixture copies.
      migrate: (persisted, version) => {
        const s = persisted as State
        if (version >= 2 || !s?.sites) return s
        const gone = Object.keys(s.sites).filter((d) => s.sites[d].isExample && !exampleFor(d))
        if (gone.length === 0) return s
        const sites = Object.fromEntries(Object.entries(s.sites).filter(([d]) => !gone.includes(d)))
        return {
          ...s,
          sites,
          currentSite: s.currentSite && gone.includes(s.currentSite) ? null : s.currentSite,
          recent: Object.fromEntries(Object.entries(s.recent ?? {}).filter(([d]) => !gone.includes(d))),
          upgrades: Object.fromEntries(Object.entries(s.upgrades ?? {}).filter(([, u]) => !gone.includes(u.domain))),
        }
      },
    }
  )
)

/** The site a screen should show: the one in the URL if known, else the current one. */
export function useSite(domain: string | null): SiteRecord | null {
  const site = useStore((s) => {
    const key = domain ?? s.currentSite
    return key ? (s.sites[key] ?? null) : null
  })
  // Opening a stored site by its link makes it the current one, so Reports shows the same site.
  const selectSite = useStore((s) => s.selectSite)
  React.useEffect(() => {
    if (site) selectSite(site.domain)
  }, [site, selectSite])
  return site
}
