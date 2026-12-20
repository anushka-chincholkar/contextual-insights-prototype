"use client"

import { exampleFor } from "@/data/examples"
import { runAdRequest, type AdRequestOutcome } from "@/lib/fixtures/ad-request"
import { buildReport } from "@/lib/fixtures/report"
import type { ApiError, BudgetResponse, ClassifyResponse, DiscoverResponse, Label, Report, SiteRecord } from "@/lib/types"

/*
 * The one place the UI gets data from (Plan §1). In P1 every function returns fixtures, in the
 * shape of the final API responses (Plan §7); later phases swap each body for a fetch to its
 * route without touching the UI.
 */

const latency = (ms: number) => new Promise((r) => setTimeout(r, ms))

export type Budget = BudgetResponse

/** GET /api/budget: today's allowance for this visitor and the shared LLM cap. */
export async function getBudget(site?: string): Promise<Budget> {
  const res = await fetch(site ? `/api/budget?site=${encodeURIComponent(site)}` : "/api/budget", { cache: "no-store" })
  if (!res.ok) throw new ApiRequestError("budget", "Couldn't read today's allowance.")
  return (await res.json()) as Budget
}

/** POST /api/report (P7). */
export async function getReport(domain: string): Promise<Report | null> {
  await latency(200)
  const example = exampleFor(domain)
  return example ? buildReport(domain, example.report) : null
}

/** POST /api/ad-request (P6). */
export async function sendAdRequest(site: SiteRecord, url: string): Promise<AdRequestOutcome> {
  await latency(150)
  return runAdRequest(site, url)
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

