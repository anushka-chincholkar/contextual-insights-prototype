"use client"

import { ApiRequestError, classifyPage } from "@/lib/api"
import type { Label } from "@/lib/types"

/*
 * One shared queue for full analyses (Plan §8): pre-crawl now, live upgrades and "Label this
 * page" later. Concurrency 1, so this browser never sends two LLM requests at once.
 * The server never sleeps (D5): `wait` means sleep retryAfterMs here and send again;
 * `retry` gets one more attempt from here, then "Couldn't classify".
 */
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

let tail: Promise<unknown> = Promise.resolve()

/** Run tasks one at a time, in the order they were queued. */
export function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = tail.then(task, task)
  tail = run.catch(() => undefined)
  return run
}

export type ClassifyOutcome =
  | { kind: "full"; label: Label }
  | { kind: "quick"; label: Label; why: "unreadable" | "budget"; reason?: string; scope?: "daily" | "site" }
  | { kind: "failed"; message: string }
  | { kind: "cancelled" }

type Hooks = {
  /** The request is waiting for the shared slot (another analysis is running). */
  onWaiting?: () => void
  onAnalysing?: () => void
  /** Stop early, for example when the visitor started another site. */
  cancelled?: () => boolean
  /** Test seams. */
  classify?: typeof classifyPage
  sleep?: (ms: number) => Promise<void>
}

export const COULDNT_CLASSIFY = "Couldn't classify this page."

export async function classifyUntilSettled(url: string, site: string, reason: "precrawl" | "upgrade", hooks: Hooks = {}): Promise<ClassifyOutcome> {
  const send = hooks.classify ?? classifyPage
  const wait = hooks.sleep ?? sleep
  let retried = false
  while (true) {
    if (hooks.cancelled?.()) return { kind: "cancelled" }
    hooks.onAnalysing?.()
    let res
    try {
      res = await send(url, site, reason)
    } catch (error) {
      return { kind: "failed", message: error instanceof ApiRequestError ? error.message : COULDNT_CLASSIFY }
    }
    switch (res.status) {
      case "ok":
        return { kind: "full", label: res.label }
      case "wait":
        hooks.onWaiting?.()
        await wait(res.retryAfterMs)
        continue
      case "retry":
        if (retried) return { kind: "failed", message: COULDNT_CLASSIFY }
        retried = true
        continue
      case "unreadable":
        return { kind: "quick", label: res.label, why: "unreadable", reason: res.reason }
      case "budget":
        return { kind: "quick", label: res.label, why: "budget", ...(res.scope ? { scope: res.scope } : {}) }
      case "failed":
        return { kind: "failed", message: res.message }
    }
  }
}
