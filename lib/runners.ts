"use client"

import { exampleFor, type ExampleSite } from "@/data/examples"
import { announce } from "@/lib/announce"
import { ApiRequestError, discoverSite, quickLabelPage } from "@/lib/api"
import { queuedPages, siteFromExample } from "@/lib/fixtures/site"
import { estimateUpliftRange } from "@/lib/price"
import { classifyUntilSettled, enqueue } from "@/lib/queue"
import { quickLabel } from "@/lib/quick-label"
import { useStore, type Crawl } from "@/lib/store"
import { cleanUrl, domainOf } from "@/lib/url"
import type { DiscoverResponse, Label, PageRecord, SiteRecord } from "@/lib/types"

/*
 * Scripted flows for the example sites (Plan D14). They run outside React, so navigating away
 * mid-crawl doesn't stop them, and they resume from the persisted state after a reload.
 * Pasted sites use the real discover + classify queue further down.
 */

export const EXAMPLE_TIMING = {
  findMs: 1500,
  quickStepMs: 180,
  fullStepMs: 1200,
  handoverMs: 900,
  /** Scripted full analysis for an unseen example page (Plan D14). */
  upgradeMs: 6000,
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
let activeCrawl: number | null = null

export function startExampleCrawl(example: ExampleSite) {
  settleBackgroundCrawl()
  useStore.getState().startCrawl({
    domain: example.domain,
    isExample: true,
    startUrl: example.startUrl,
    phase: "finding",
    found: null,
    chosen: example.full.map((l) => l.url),
    pages: [],
    startedAt: Date.now(),
  })
  void runExampleCrawl(example)
}

/** Picks up a crawl the page was reloaded in the middle of. */
export function resumeCrawl() {
  const crawl = useStore.getState().crawl
  // A failure message belongs to the attempt that made it; don't bring it back after a reload.
  if (crawl?.phase === "failed") useStore.getState().clearCrawl()
  if (!crawl || crawl.phase === "done" || crawl.phase === "failed" || activeCrawl === crawl.startedAt) return
  if (!crawl.isExample) {
    void runSiteCrawl()
    return
  }
  const example = exampleFor(crawl.domain)
  if (example) void runExampleCrawl(example)
}

async function runExampleCrawl(example: ExampleSite) {
  const store = useStore.getState
  const crawl = store().crawl
  if (!crawl) return
  const id = crawl.startedAt
  activeCrawl = id
  const stillMine = () => store().crawl?.startedAt === id

  if (crawl.phase === "finding") {
    await sleep(EXAMPLE_TIMING.findMs)
    if (!stillMine()) return
    store().patchCrawl({ found: example.found, pages: queuedPages(example), phase: "labelling" })
  }

  const quickLoop = async () => {
    for (const label of example.quick) {
      if (store().crawl?.pages.find((p) => p.url === label.url)?.state === "quick") continue
      await sleep(EXAMPLE_TIMING.quickStepMs)
      if (!stillMine()) return
      store().patchCrawlPage(label.url, { state: "quick", label })
    }
  }

  const fullLoop = async () => {
    for (const [i, label] of example.full.entries()) {
      if (store().crawl?.pages.find((p) => p.url === label.url)?.state === "full") continue
      store().patchCrawlPage(label.url, { state: "analysing" })
      await sleep(EXAMPLE_TIMING.fullStepMs)
      if (!stillMine()) return
      store().patchCrawlPage(label.url, { state: "full", label })
      announce(`Page ${i + 1} of ${example.full.length} labelled`)
    }
  }

  await Promise.all([quickLoop(), fullLoop()])
  if (!stillMine()) return
  await sleep(EXAMPLE_TIMING.handoverMs)
  if (!stillMine()) return
  store().finishCrawl(siteFromExample(example))
  announce("Labelling finished. Your site overview is open.")
  activeCrawl = null
}

const scheduled = new Set<string>()

/** Queue an unseen page for full analysis; on example sites the result is precomputed. */
/** false when the page is already waiting or done, so a repeat request doesn't queue it again. */
export function queueExampleUpgrade(domain: string, url: string) {
  const current = useStore.getState().upgrades[url]
  if (current?.status === "pending" || current?.status === "done") return false
  useStore.getState().queueUpgrade(domain, url)
  scheduleUpgrade(domain, url, EXAMPLE_TIMING.upgradeMs)
  return true
}

function scheduleUpgrade(domain: string, url: string, delay: number) {
  if (scheduled.has(url)) return
  scheduled.add(url)
  setTimeout(() => {
    scheduled.delete(url)
    useStore.getState().completeUpgrade(domain, url)
    announce("Full label ready. The next request gets it from the cache.")
  }, Math.max(0, delay))
}

/** Finish or reschedule upgrades that were pending when the page reloaded. */
export function resumeUpgrades() {
  const { upgrades, sites } = useStore.getState()
  for (const u of Object.values(upgrades)) {
    if (u.status !== "pending") continue
    if (sites[u.domain]?.isExample) scheduleUpgrade(u.domain, u.url, u.queuedAt + EXAMPLE_TIMING.upgradeMs - Date.now())
    else void runLiveUpgrade(u.domain, u.url)
  }
}

/*
 * A live request missed on a real site (PRD F6, Plan §3.1 step 5): the page goes on the shared
 * queue as an upgrade (it draws on the site's allowance, D13). When the full label lands the
 * site's row updates and the next request is a cache hit.
 */
const BUSY = "Queued; full analysis is busy right now"
const running = new Set<string>()

export function queueLiveUpgrade(domain: string, url: string) {
  const current = useStore.getState().upgrades[url]
  if (current?.status === "pending" || current?.status === "done") return false
  useStore.getState().queueUpgrade(domain, url)
  void runLiveUpgrade(domain, url)
  return true
}

async function runLiveUpgrade(domain: string, url: string) {
  if (running.has(url)) return
  running.add(url)
  try {
    const outcome = await enqueue(() => classifyUntilSettled(url, domain, "upgrade"))
    const store = useStore.getState()
    switch (outcome.kind) {
      case "full":
        store.completeUpgrade(domain, url, outcome.label)
        announce("Full label ready. The next request gets it from the cache.")
        return
      case "quick":
        store.blockUpgrade(url, outcome.why === "budget" ? BUSY : `${outcome.reason ?? "We couldn't read the page"}, so it keeps its quick label`)
        return
      case "failed":
        store.blockUpgrade(url, `${outcome.message} It keeps its quick label.`)
        return
      case "cancelled":
        return
    }
  } finally {
    running.delete(url)
  }
}

/*
 * Pre-crawl for a pasted site (PRD F3 and F4, Plan §3.1, D25):
 *   finding: POST /api/discover finds and chooses the pages (or returns a site already analysed);
 *   labelling: quick labels for the shown pages (4 at a time), and the chosen pages through the
 *     shared one-at-a-time queue to /api/classify;
 *   at 45 s, if pages are still labelling, the overview opens anyway ("background") and the
 *     remaining rows update in place; when everything settles the crawl ends.
 * Like the example crawl it runs outside React and resumes from the persisted state.
 */
export const HANDOVER_MS = 45_000
const QUICK_CONCURRENCY = 4
const DISCOVER_FAILED = "We couldn't look through your site. Try again."
const NOTICE = {
  unreadable: { text: "We couldn’t read some pages, so they have quick labels. In practice, sites allow our crawler.", variant: "warning" as const },
  budget: { text: "Full analysis is busy right now, so new pages have quick labels for the moment.", variant: "info" as const },
  failed: { text: "We couldn't classify some pages, so they have quick labels for now.", variant: "warning" as const },
}

export function startSiteCrawl(input: string) {
  settleBackgroundCrawl()
  useStore.getState().startCrawl({
    domain: domainOf(cleanUrl(input)),
    isExample: false,
    startUrl: input,
    phase: "finding",
    found: null,
    chosen: [],
    pages: [],
    startedAt: Date.now(),
  })
  void runSiteCrawl()
}

/**
 * Starting another site stops a crawl that's labelling in the background: its unfinished rows
 * keep the quick labels they already show.
 */
export function settleBackgroundCrawl() {
  const store = useStore.getState()
  const crawl = store.crawl
  if (crawl?.phase !== "background") return
  for (const p of crawl.pages)
    if (p.state === "queued" || p.state === "analysing") store.patchSitePage(crawl.domain, p.url, { state: "quick" })
  store.clearCrawl()
}

/** A row as the overview shows it: every row has a label, quick until the full one lands. */
export function siteRow(page: PageRecord): PageRecord {
  const label = page.label ?? quickLabel(page.url, page.title)
  const state = label.label_type === "full" ? "full" : page.state === "queued" || page.state === "analysing" ? page.state : "quick"
  return { ...page, label, state }
}

export function buildSite(crawl: Crawl): SiteRecord {
  const pages = crawl.pages.map(siteRow)
  const notices = crawl.notices ?? []
  return {
    domain: crawl.domain,
    isExample: false,
    found: crawl.found ?? pages.length,
    chosen: crawl.chosen,
    pages,
    unseenPool: (crawl.unseenPool ?? []).map((p) => ({ url: p.url, path: p.path, title: p.title, quick: quickLabel(p.url, p.title) })),
    estimatedUplift: estimateUpliftRange(pages.map((p) => p.label!)),
    analysedAt: Date.now(),
    ...(notices.length > 0
      ? { notice: notices.map((n) => n.text).join(" "), noticeVariant: notices.some((n) => n.variant === "warning") ? "warning" : "info" }
      : {}),
  }
}

async function runSiteCrawl() {
  const store = useStore.getState
  const first = store().crawl
  if (!first) return
  const id = first.startedAt
  activeCrawl = id
  const mine = () => store().crawl?.startedAt === id
  const domain = first.domain

  if (first.phase === "finding") {
    let res: DiscoverResponse
    try {
      res = await discoverSite(cleanUrl(first.startUrl))
    } catch (error) {
      if (!mine()) return
      const limit = error instanceof ApiRequestError && error.code === "visitor_limit"
      const message = error instanceof ApiRequestError ? error.message : DISCOVER_FAILED
      store().patchCrawl({ phase: "failed", error: message, ...(limit ? { errorKind: "visitor_limit" as const } : {}) })
      announce(message)
      activeCrawl = null
      return
    }
    if (!mine()) return
    if (res.isExample) {
      const example = exampleFor(res.domain)
      if (example) startExampleCrawl(example)
      return
    }
    const labels = new Map((res.labels ?? []).map((l) => [l.url, l]))
    const pages: PageRecord[] = res.visible.map((p) => {
      const label = labels.get(p.url)
      return label ? { ...p, state: label.label_type === "full" ? "full" : "quick", label } : { ...p, state: "queued" }
    })
    store().patchCrawl({
      found: res.found,
      chosen: res.chosen,
      pages,
      unseenPool: res.unseenPool,
      phase: "labelling",
      notices: res.notice ? [{ text: res.notice, variant: "info" }] : [],
    })
    announce(res.cached ? "This site was analysed before. Opening it." : `${res.found} pages found`)
  }

  const crawlNow = () => store().crawl!
  const chosen = crawlNow().chosen

  /** Update a row on screen 1 and, after the handover, on the overview too. */
  const setPage = (url: string, patch: Partial<PageRecord>) => {
    store().patchCrawlPage(url, patch)
    const c = store().crawl
    if (c?.phase !== "background") return
    const row = c.pages.find((p) => p.url === url)
    if (row) store().patchSitePage(domain, url, siteRow(row))
  }
  const addNotice = (notice: { text: string; variant: "info" | "warning" }) => {
    const c = crawlNow()
    if ((c.notices ?? []).some((n) => n.text === notice.text)) return
    store().patchCrawl({ notices: [...(c.notices ?? []), notice] })
    if (store().crawl?.phase === "background") {
      const site = buildSite(crawlNow())
      store().patchSite(domain, { notice: site.notice, noticeVariant: site.noticeVariant })
    }
  }

  const handover = setTimeout(
    () => {
      const c = store().crawl
      if (!c || c.startedAt !== id || c.phase !== "labelling") return
      store().handoverCrawl(buildSite(c))
      announce("Your site overview is open. The remaining pages keep labelling here.")
    },
    Math.max(0, id + HANDOVER_MS - Date.now())
  )

  const quickLoop = async () => {
    const todo = crawlNow().pages.filter((p) => !chosen.includes(p.url) && !p.label)
    const worker = async () => {
      while (todo.length > 0 && mine()) {
        const page = todo.shift()!
        let label: Label
        try {
          label = await quickLabelPage(page.url, page.title)
        } catch {
          label = quickLabel(page.url, page.title)
        }
        if (mine()) setPage(page.url, { state: "quick", label })
      }
    }
    await Promise.all(Array.from({ length: QUICK_CONCURRENCY }, worker))
  }

  const fullLoop = async () => {
    for (const url of chosen) {
      const page = crawlNow().pages.find((p) => p.url === url)
      if (!page || page.state === "full" || page.state === "unreadable" || page.state === "failed") continue
      const outcome = await enqueue(() =>
        classifyUntilSettled(url, domain, "precrawl", {
          cancelled: () => !mine(),
          onWaiting: () => mine() && setPage(url, { state: "queued" }),
          onAnalysing: () => mine() && setPage(url, { state: "analysing" }),
        })
      )
      if (!mine() || outcome.kind === "cancelled") return
      switch (outcome.kind) {
        case "full": {
          setPage(url, { state: "full", label: outcome.label })
          const done = crawlNow().pages.filter((p) => chosen.includes(p.url) && p.state === "full").length
          announce(`Page ${done} of ${chosen.length} labelled`)
          break
        }
        case "quick":
          setPage(url, { state: outcome.why === "unreadable" ? "unreadable" : "quick", label: outcome.label })
          addNotice(NOTICE[outcome.why])
          break
        case "failed":
          setPage(url, { state: "failed", label: quickLabel(url, page.title) })
          addNotice(NOTICE.failed)
          break
      }
    }
  }

  await Promise.all([quickLoop(), fullLoop()])
  clearTimeout(handover)
  if (!mine()) return
  activeCrawl = null

  const c = crawlNow()
  if (c.phase === "background") {
    // The overview is already open: settle its rows and end the crawl.
    const finished = buildSite(c)
    const rows = new Map(finished.pages.map((p) => [p.url, p]))
    const site = store().sites[domain]
    store().patchSite(domain, {
      pages: site ? site.pages.map((p) => rows.get(p.url) ?? p) : finished.pages,
      estimatedUplift: finished.estimatedUplift,
      notice: finished.notice,
      noticeVariant: finished.noticeVariant,
    })
    store().clearCrawl()
    announce("All pages labelled.")
    return
  }
  await sleep(EXAMPLE_TIMING.handoverMs)
  if (!mine()) return
  store().finishCrawl(buildSite(c))
  announce("Labelling finished. Your site overview is open.")
}
