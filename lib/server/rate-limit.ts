import { kv, type KV } from "@/lib/server/kv"
import type { Env } from "@/lib/server/env"

/*
 * Shared LLM budget (PRD §8, Plan §6 rate-limit.ts, D3 and D5). A call may start only when:
 *   1. today's count (UTC) is under LLM_DAILY_CAP,
 *   2. LLM_MIN_SPACING_MS has passed since the last call,
 *   3. the last 60 s of tokens are under LLM_TPM_BUDGET, and no Groq cooldown is active,
 *   4. a conditional write of last-call wins, so two instances can't take the same slot.
 * The server never sleeps: callers get { wait, retryAfterMs } and the browser retries.
 */
export type Claim = { ok: true } | { ok: false; wait: true; retryAfterMs: number } | { ok: false; budget: true }

type Limits = Pick<Env, "dailyCap" | "minSpacingMs" | "tpmBudget">
type Window = { entries: { at: number; tokens: number }[] }
const WINDOW_MS = 60_000

export const dayKey = (now: number) => `llm-${new Date(now).toISOString().slice(0, 10)}`

/** Retry a read-modify-write a few times on a lost race; a small overshoot is accepted after that. */
export async function update<T>(store: KV, key: string, init: T, change: (value: T) => T) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const row = await store.get<T>(key)
    const next = change(row ? row.data : init)
    const { modified } = await store.set(key, next, row ? { onlyIfMatch: row.etag } : { onlyIfNew: true })
    if (modified) return next
  }
  return null
}

export async function usedToday(now: number, store: KV = kv("budget")): Promise<number> {
  return (await store.get<{ count: number }>(dayKey(now)))?.data.count ?? 0
}

export async function claimSlot(limits: Limits, now: number, store: KV = kv("budget")): Promise<Claim> {
  if ((await usedToday(now, store)) >= limits.dailyCap) return { ok: false, budget: true }

  const cooldown = await store.get<{ until: number }>("cooldown")
  if (cooldown && cooldown.data.until > now) return { ok: false, wait: true, retryAfterMs: cooldown.data.until - now }

  const last = await store.get<{ at: number }>("last-call")
  if (last && now - last.data.at < limits.minSpacingMs)
    return { ok: false, wait: true, retryAfterMs: limits.minSpacingMs - (now - last.data.at) }

  const window = await store.get<Window>("tokens-window")
  const recent = (window?.data.entries ?? []).filter((e) => now - e.at < WINDOW_MS)
  const used = recent.reduce((sum, e) => sum + e.tokens, 0)
  if (used >= limits.tpmBudget) {
    const oldest = Math.min(...recent.map((e) => e.at))
    return { ok: false, wait: true, retryAfterMs: Math.max(1000, oldest + WINDOW_MS - now) }
  }

  const { modified } = await store.set("last-call", { at: now }, last ? { onlyIfMatch: last.etag } : { onlyIfNew: true })
  if (!modified) return { ok: false, wait: true, retryAfterMs: limits.minSpacingMs }

  await update(store, dayKey(now), { count: 0 }, (v) => ({ count: v.count + 1 }))
  return { ok: true }
}

/*
 * Upgrades on request (Plan D13): "Label this page" and live-request upgrades may make
 * LIVE_UPGRADES_PER_SITE model calls per site per day, on top of the shared daily cap.
 */
export const upgradeKey = (domain: string, now: number) => `upgrades-${new Date(now).toISOString().slice(0, 10)}-${domain}`

export async function upgradesUsed(domain: string, now: number, store: KV = kv("budget")): Promise<number> {
  return (await store.get<{ count: number }>(upgradeKey(domain, now)))?.data.count ?? 0
}

export async function countUpgrade(domain: string, now: number, delta: 1 | -1, store: KV = kv("budget")) {
  await update(store, upgradeKey(domain, now), { count: 0 }, (v) => ({ count: Math.max(0, v.count + delta) }))
}

/** Feed the token gate with what a call used; honour Groq's own remaining-token header too. */
export async function recordUsage(
  tokens: number,
  now: number,
  groq: { remainingTokens: number | null; resetTokensMs: number | null } = { remainingTokens: null, resetTokensMs: null },
  store: KV = kv("budget")
) {
  if (tokens > 0)
    await update<Window>(store, "tokens-window", { entries: [] }, (w) => ({
      entries: [...w.entries.filter((e) => now - e.at < WINDOW_MS), { at: now, tokens }],
    }))
  // Fewer than about one call's worth of tokens left: pause until Groq's window resets.
  if (groq.remainingTokens !== null && groq.remainingTokens < 2000 && groq.resetTokensMs)
    await store.set("cooldown", { until: now + groq.resetTokensMs })
}

/** Give back a claimed call that never reached the model (for example a timeout before sending). */
export async function releaseSlot(now: number, store: KV = kv("budget")) {
  await update(store, dayKey(now), { count: 0 }, (v) => ({ count: Math.max(0, v.count - 1) }))
}

/** The model for today: the fallback once the primary's daily quota has run out. */
export async function activeModel(primary: string, now: number, store: KV = kv("budget")) {
  const switched = await store.get<{ model: string }>(`model-${dayKey(now).slice(4)}`)
  return switched?.data.model || primary
}

export async function switchToFallback(fallback: string, now: number, store: KV = kv("budget")) {
  await store.set(`model-${dayKey(now).slice(4)}`, { model: fallback })
}
