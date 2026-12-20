import { createHash } from "node:crypto"
import { kv, type KV } from "@/lib/server/kv"
import { update } from "@/lib/server/rate-limit"

/*
 * Visitor allowance (PRD §6, Plan §3.2): each visitor may add MAX_NEW_SITES_PER_VISITOR new
 * sites a day. A visitor is sha256(ip + UTC date + VISITOR_SALT): no IP is stored, and the
 * key changes daily. Example sites and sites already analysed (by anyone) don't count.
 */
export function visitorIp(headers: Headers): string {
  return (
    headers.get("x-nf-client-connection-ip") ||
    headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    headers.get("x-real-ip") ||
    "local"
  )
}

let warned = false
export function visitorKey(ip: string, now: number, salt: string): string {
  if (!salt && !warned) {
    console.warn("[visitors] VISITOR_SALT is not set; visitor keys use an unsalted hash.")
    warned = true
  }
  const day = new Date(now).toISOString().slice(0, 10)
  return createHash("sha256").update(`${ip}|${day}|${salt}`).digest("hex")
}

export async function sitesAddedToday(key: string, store: KV = kv("visitors")): Promise<number> {
  return (await store.get<{ count: number }>(key))?.data.count ?? 0
}

export async function countNewSite(key: string, store: KV = kv("visitors")): Promise<void> {
  await update(store, key, { count: 0 }, (v) => ({ count: v.count + 1 }))
}
