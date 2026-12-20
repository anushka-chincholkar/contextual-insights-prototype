"use client"

import { exampleFor, type ExampleSite } from "@/data/examples"
import { announce } from "@/lib/announce"
import { queuedPages, siteFromExample } from "@/lib/fixtures/site"
import { useStore } from "@/lib/store"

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
  if (!crawl || crawl.phase === "done" || activeCrawl === crawl.startedAt) return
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
