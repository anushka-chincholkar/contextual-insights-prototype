"use client"

import { exampleFor, type ExampleSite } from "@/data/examples"
import { announce } from "@/lib/announce"
import { ApiRequestError, classifyPage } from "@/lib/api"
import { pageFromLabel, queuedPages, siteFromExample } from "@/lib/fixtures/site"
import { estimateUpliftRange } from "@/lib/price"
import { titleFromSlug } from "@/lib/quick-label"
import { useStore } from "@/lib/store"
import { cleanUrl, domainOf, pathOf, sectionOf } from "@/lib/url"
import type { Label, SiteRecord } from "@/lib/types"

/*
 * Scripted flows for the example sites (Plan D14). They run outside React, so navigating away
 * mid-crawl doesn't stop them, and they resume from the persisted state after a reload.
 * P4 replaces the crawl with the real discover + classify queue for pasted sites.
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
    void runSingleClassify()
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
export function queueExampleUpgrade(domain: string, url: string) {
  useStore.getState().queueUpgrade(domain, url)
  scheduleUpgrade(domain, url, EXAMPLE_TIMING.upgradeMs)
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
  for (const u of Object.values(useStore.getState().upgrades)) {
    if (u.status !== "pending") continue
    scheduleUpgrade(u.domain, u.url, u.queuedAt + EXAMPLE_TIMING.upgradeMs - Date.now())
  }
}

/*
 * P2 temporary path (Plan §10): a pasted page that isn't an example is classified on its own,
 * then the overview opens with that page (added to any pages already analysed for the site).
 * P4 replaces this with discovery and the five-page pre-crawl queue.
 */
const BUDGET_NOTICE = "Today's page analysis allowance is used up, so this page has a quick label for now. Try again tomorrow."

export function startSiteClassify(input: string) {
  const url = cleanUrl(input)
  const path = pathOf(url)
  useStore.getState().startCrawl({
    domain: domainOf(url),
    isExample: false,
    startUrl: input,
    phase: "labelling",
    found: 1,
    chosen: [url],
    pages: [{ url, path, section: sectionOf(path), title: titleFromSlug(url), state: "analysing" }],
    startedAt: Date.now(),
  })
  void runSingleClassify()
}

async function runSingleClassify() {
  const store = useStore.getState
  const crawl = store().crawl
  if (!crawl) return
  const id = crawl.startedAt
  activeCrawl = id
  const stillMine = () => store().crawl?.startedAt === id
  const url = crawl.chosen[0]

  const fail = (message: string) => {
    store().patchCrawlPage(url, { state: "failed" })
    store().patchCrawl({ phase: "failed", error: message })
    announce(message)
    activeCrawl = null
  }
  const finish = async (label: Label, notice?: string) => {
    store().patchCrawlPage(url, { state: label.label_type === "full" ? "full" : "unreadable", label })
    announce(label.label_type === "full" ? "Page labelled" : "Quick label used")
    await sleep(EXAMPLE_TIMING.handoverMs)
    if (!stillMine()) return
    store().finishCrawl(mergeSite(crawl.domain, label, notice))
    announce("Labelling finished. Your site overview is open.")
    activeCrawl = null
  }

  let retried = false
  while (stillMine()) {
    store().patchCrawlPage(url, { state: "analysing" })
    let res
    try {
      res = await classifyPage(url, crawl.domain, "precrawl")
    } catch (error) {
      if (stillMine()) fail(error instanceof ApiRequestError ? error.message : "Couldn't classify this page. Try another article.")
      return
    }
    if (!stillMine()) return
    switch (res.status) {
      case "ok":
        return finish(res.label)
      case "wait":
        // Another analysis has the shared slot; show the row as queued and try again (Plan D5).
        store().patchCrawlPage(url, { state: "queued" })
        await sleep(res.retryAfterMs)
        continue
      case "retry":
        if (!retried) {
          retried = true
          continue
        }
        return fail("Couldn't classify this page. Try another article.")
      case "unreadable":
        return finish(res.label, `${res.reason}, so this page has a quick label from its address.`)
      case "budget":
        return finish(res.label, BUDGET_NOTICE)
      case "failed":
        return fail(res.message)
    }
  }
}

/** The site record after one more page: earlier pages for the domain are kept. */
function mergeSite(domain: string, label: Label, notice?: string): SiteRecord {
  const existing = useStore.getState().sites[domain]
  const others = (existing?.pages ?? []).filter((p) => p.url !== label.url)
  const pages = [pageFromLabel(label), ...others]
  const labels = pages.flatMap((p) => (p.label ? [p.label] : []))
  return {
    domain,
    isExample: false,
    found: pages.length,
    chosen: [...new Set([label.url, ...(existing?.chosen ?? [])])].slice(0, 5),
    pages,
    unseenPool: existing?.unseenPool ?? [],
    estimatedUplift: estimateUpliftRange(labels),
    analysedAt: Date.now(),
    notice,
  }
}
