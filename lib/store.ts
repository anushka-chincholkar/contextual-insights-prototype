"use client"

import { create } from "zustand"
import { persist, createJSONStorage } from "zustand/middleware"
import { pageFromLabel } from "@/lib/fixtures/site"
import type { PageRecord, SiteRecord, TraceResult } from "@/lib/types"

/*
 * Client state (Plan §8), persisted to localStorage. Screens that read it render only in the
 * browser (use(browser()) inside Suspense), so the persisted state never mismatches server HTML.
 */

export type CrawlPhase = "finding" | "labelling" | "done" | "failed"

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
}

export type Upgrade = {
  domain: string
  url: string
  status: "pending" | "done"
  queuedAt: number
  doneAt?: number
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
  startCrawl: (crawl: Crawl) => void
  patchCrawl: (patch: Partial<Crawl>) => void
  patchCrawlPage: (url: string, patch: Partial<PageRecord>) => void
  finishCrawl: (site: SiteRecord) => void
  clearCrawl: () => void
  addRecent: (result: TraceResult) => void
  queueUpgrade: (domain: string, url: string) => void
  completeUpgrade: (domain: string, url: string) => void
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
      finishCrawl: (site) =>
        set((s) => ({
          sites: { ...s.sites, [site.domain]: site },
          currentSite: site.domain,
          crawl: s.crawl ? { ...s.crawl, phase: "done" } : null,
          // A fresh crawl starts the live view and upgrades afresh for that site.
          recent: { ...s.recent, [site.domain]: [] },
          upgrades: Object.fromEntries(Object.entries(s.upgrades).filter(([, u]) => u.domain !== site.domain)),
        })),
      clearCrawl: () => set({ crawl: null }),

      addRecent: (result) =>
        set((s) => ({
          recent: {
            ...s.recent,
            [result.domain]: [result, ...(s.recent[result.domain] ?? []).filter((r) => r.id !== result.id)].slice(0, MAX_RECENT),
          },
        })),

      queueUpgrade: (domain, url) =>
        set((s) => ({ upgrades: { ...s.upgrades, [url]: { domain, url, status: "pending", queuedAt: Date.now() } } })),
      completeUpgrade: (domain, url) =>
        set((s) => {
          const site = s.sites[domain]
          const pool = site?.unseenPool.find((p) => p.url === url)
          const upgrade = s.upgrades[url]
          if (!site || !pool?.full || !upgrade) return s
          return {
            sites: {
              ...s.sites,
              [domain]: {
                ...site,
                pages: [...site.pages, pageFromLabel(pool.full)],
                unseenPool: site.unseenPool.filter((p) => p.url !== url),
              },
            },
            upgrades: { ...s.upgrades, [url]: { ...upgrade, status: "done", doneAt: Date.now() } },
          }
        }),
    }),
    {
      name: "contextual-insights-v1",
      storage: createJSONStorage(() => localStorage),
      version: 1,
    }
  )
)

/** The site a screen should show: the one in the URL if known, else the current one. */
export function useSite(domain: string | null): SiteRecord | null {
  return useStore((s) => {
    const key = domain ?? s.currentSite
    return key ? (s.sites[key] ?? null) : null
  })
}
