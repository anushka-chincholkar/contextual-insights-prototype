import { getLabel, isCurrentLabel, LABEL_VERSION, putLabel } from "@/lib/server/cache"
import { env as readEnv, type Env } from "@/lib/server/env"
import { extract } from "@/lib/server/extract"
import { fetchPage, type FetchResult } from "@/lib/server/fetch-page"
import { classifyWithGroq, type GroqResult } from "@/lib/server/groq"
import { activeModel, claimSlot, countUpgrade, recordUsage, releaseSlot, switchToFallback, upgradesUsed } from "@/lib/server/rate-limit"
import { quickLabel } from "@/lib/quick-label"
import { cleanUrl, pathOf, sectionOf } from "@/lib/url"
import type { ClassifyResponse, Label } from "@/lib/types"

/*
 * One page, end to end (PRD F1, Plan §3.1 and §3.3, D4): cache → fetch (4.5 s) → extract →
 * slot claim → Groq (what's left of 9 s, minus 0.5 s) → validate → store. A bad model answer
 * is retried in-request only if 3 s or more remain; otherwise the browser retries once.
 */
export const DEADLINE_MS = 9000
const FETCH_MS = 4500
const RESERVE_MS = 500
const RETRY_MIN_MS = 3000
const THIN_CONFIDENCE_CAP = 0.5

export type ClassifyDeps = {
  now?: () => number
  env?: Env
  fetchPage?: (url: string, timeoutMs: number) => Promise<FetchResult>
  groq?: typeof classifyWithGroq
  /** A requested upgrade for this site: draws on its daily upgrade allowance (D13). Cache hits are free. */
  upgradeFor?: string
}

const READ_FAILURE: Record<string, string> = {
  blocked: "The site blocked our reader",
  timeout: "The page took too long to load",
  not_html: "That address isn't a web page",
  too_large: "The page is too large to read",
  unreachable: "We couldn't reach the page",
}

export async function classifyPage(rawUrl: string, deps: ClassifyDeps = {}): Promise<ClassifyResponse> {
  const now = deps.now ?? Date.now
  const settings = deps.env ?? readEnv()
  const started = now()
  const left = () => DEADLINE_MS - (now() - started)
  const url = cleanUrl(rawUrl)
  // Step timings go to the function log, to show where a slow request spends its time.
  const mark = (step: string) => console.info(`[classify] ${step} at ${now() - started} ms`)

  const cached = await getLabel(url)
  mark("cache read")
  if (cached?.label_type === "full" && isCurrentLabel(cached)) return { status: "ok", label: cached, cached: true }
  // A full label from older labelling rules is redone, but it beats a quick label when we can't.
  const stale = cached?.label_type === "full" ? cached : null

  if (!settings.groqApiKey) return { status: "failed", message: "Page analysis isn't set up on this server yet." }

  const page = await (deps.fetchPage ?? fetchPage)(url, Math.min(FETCH_MS, left() - RESERVE_MS))
  mark(page.ok ? "page fetched" : `page fetch failed (${page.kind})`)
  if (!page.ok) {
    if (page.kind === "unsafe") return { status: "failed", message: page.detail }
    // A missing page gets no label: there's nothing to place ads beside.
    if (page.kind === "not_found") return { status: "failed", message: "That page doesn't exist. Check the address and try again." }
    if (stale) return { status: "ok", label: stale, cached: true }
    const label = quickLabel(url)
    await putLabel(label)
    return { status: "unreadable", label, reason: READ_FAILURE[page.kind] ?? "We couldn't read the page" }
  }

  const content = extract(page.html, url, settings.pageWordLimit)
  const fallback = () => quickLabel(url, content.title, content.description)

  const site = deps.upgradeFor
  if (site && (await upgradesUsed(site, now())) >= settings.liveUpgradesPerSite) {
    if (stale) return { status: "ok", label: stale, cached: true }
    return { status: "budget", label: fallback(), scope: "site" }
  }

  const claim = await claimSlot(settings, now())
  mark(claim.ok ? "slot claimed" : "no slot")
  if (!claim.ok) {
    if ("budget" in claim) {
      if (stale) return { status: "ok", label: stale, cached: true }
      const label = fallback()
      await putLabel(label)
      return { status: "budget", label }
    }
    return { status: "wait", retryAfterMs: Math.ceil(claim.retryAfterMs) }
  }
  if (site) await countUpgrade(site, now(), 1)

  const model = await activeModel(settings.groqModel, now())
  const call = deps.groq ?? classifyWithGroq
  const ask = () => call({ apiKey: settings.groqApiKey, model, url, page: content, timeoutMs: left() - RESERVE_MS })

  let result: GroqResult = await ask()
  mark(`model answered (${result.kind})`)
  if (result.kind === "invalid") {
    await recordUsage(result.tokens, now())
    if (left() < RETRY_MIN_MS) return { status: "retry" }
    result = await ask()
  }

  switch (result.kind) {
    case "ok": {
      await recordUsage(result.tokens, now(), result)
      const confidence = content.thin ? Math.min(result.output.confidence, THIN_CONFIDENCE_CAP) : result.output.confidence
      const label: Label = {
        url,
        title: content.title || quickLabel(url).title,
        section: sectionOf(pathOf(url)),
        label_type: "full",
        ...result.output,
        confidence: Math.round(confidence * 100) / 100,
        language: content.language || "en",
        created_at: now(),
        label_version: LABEL_VERSION,
        ...(content.thin ? { note: "Thin page: little text to read, so confidence is low" } : {}),
      }
      await putLabel(label)
      return { status: "ok", label, cached: false }
    }
    case "invalid":
      await recordUsage(result.tokens, now())
      return { status: "retry" }
    case "rate_limited":
      return { status: "wait", retryAfterMs: Math.ceil(result.retryAfterMs) }
    case "daily_quota":
      if (settings.groqFallbackModel && model !== settings.groqFallbackModel) {
        await switchToFallback(settings.groqFallbackModel, now())
        return { status: "wait", retryAfterMs: 1000 }
      }
      if (stale) return { status: "ok", label: stale, cached: true }
      return { status: "budget", label: fallback() }
    case "timeout":
      return { status: "retry" }
    case "error":
      await releaseSlot(now())
      if (site) await countUpgrade(site, now(), -1)
      console.error("[classify]", result.detail)
      return { status: "failed", message: "Couldn't classify this page." }
  }
}
