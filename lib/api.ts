"use client"

import { checkAddress, runAdRequest, type AdRequestOutcome } from "@/lib/fixtures/ad-request"
import type { ApiError, BudgetResponse, ClassifyResponse, DiscoverResponse, Label, Report, SiteRecord, TraceResult } from "@/lib/types"

/*
 * The one place the UI gets data from (Plan §1): each function calls its route (Plan §7).
 * Example sites' ad requests run in the browser (Plan D14).
 */

export type Budget = BudgetResponse

/** GET /api/budget: today's allowance for this visitor and the shared LLM cap. */
export async function getBudget(site?: string): Promise<Budget> {
  const res = await fetch(site ? `/api/budget?site=${encodeURIComponent(site)}` : "/api/budget", { cache: "no-store" })
  if (!res.ok) throw new ApiRequestError("budget", "Couldn't read today's allowance.")
  return (await res.json()) as Budget
}

/** POST /api/report: the content value report from the labels the overview shows. null: nothing to report. */
export async function getReport(site: SiteRecord): Promise<Report | null> {
  const labels = site.pages.flatMap((p) => (p.label ? [p.label] : []))
  try {
    return await post<Report>("/api/report", { domain: site.domain, labels })
  } catch (error) {
    if (error instanceof ApiRequestError && error.code === "no_site") return null
    throw error
  }
}

/**
 * POST /api/ad-request: one traced ad request. Example sites run the same trace in the browser
 * (Plan D14). The page's known title, if any, sharpens the quick label on a miss.
 */
export async function sendAdRequest(site: SiteRecord, url: string, title?: string): Promise<AdRequestOutcome> {
  if (site.isExample) return runAdRequest(site, url)
  const invalid = checkAddress(site, url)
  if (invalid) return { ok: false, message: invalid }
  try {
    const result = await post<TraceResult>("/api/ad-request", { site: site.domain, url, ...(title ? { title } : {}) })
    return { ok: true, result }
  } catch (error) {
    return { ok: false, message: error instanceof ApiRequestError ? error.message : "The ad request didn't go through. Try again." }
  }
}

/** Thrown for 4xx and 5xx responses; the message is written for the reader. */
export class ApiRequestError extends Error {
  constructor(
    public code: string,
    message: string
  ) {
    super(message)
  }
}

async function post<T>(path: string, body: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
  } catch {
    throw new ApiRequestError("network", "We couldn't reach the server. Check your connection and try again.")
  }
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as ApiError | null
    throw new ApiRequestError(err?.error.code ?? "http", err?.error.message ?? "Something went wrong. Try again.")
  }
  return (await res.json()) as T
}

/** POST /api/classify (P2). */
export function classifyPage(url: string, site: string, reason: "precrawl" | "upgrade") {
  return post<ClassifyResponse>("/api/classify", { url, site, reason })
}

/** POST /api/discover: find and choose a site's pages, or return them if already analysed. */
export function discoverSite(url: string) {
  return post<DiscoverResponse>("/api/discover", { url })
}

/** POST /api/quick-label: an instant rules-based label from the address and title. */
export async function quickLabelPage(url: string, title?: string) {
  return (await post<{ label: Label }>("/api/quick-label", { url, title })).label
}

