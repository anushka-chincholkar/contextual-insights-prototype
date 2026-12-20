"use client"

import { exampleFor } from "@/data/examples"
import { runAdRequest, type AdRequestOutcome } from "@/lib/fixtures/ad-request"
import { buildReport } from "@/lib/fixtures/report"
import type { Report, SiteRecord } from "@/lib/types"

/*
 * The one place the UI gets data from (Plan §1). In P1 every function returns fixtures, in the
 * shape of the final API responses (Plan §7); later phases swap each body for a fetch to its
 * route without touching the UI.
 */

const latency = (ms: number) => new Promise((r) => setTimeout(r, ms))

export type Budget = { sitesRemaining: number; llmRemaining: number }

/** GET /api/budget (P4). */
export async function getBudget(): Promise<Budget> {
  await latency(120)
  return { sitesRemaining: 3, llmRemaining: 90 }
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
