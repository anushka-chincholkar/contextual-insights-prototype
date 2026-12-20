import { EXAMPLES } from "@/data/examples"
import { kv, type KV } from "@/lib/server/kv"
import { domainOf, pathOf } from "@/lib/url"
import type { Label } from "@/lib/types"

/*
 * Label cache (Plan §6 cache.ts, §3.2). Example sites are read-only and checked first (D14);
 * then the `labels` store, keyed "<domain>/<encoded path>" so one prefix lists a site.
 * A full label is never replaced by a quick one. Full labels are also kept in this
 * instance's memory, the context-store stand-in that /api/ad-request reads first (D7).
 */
/*
 * Bump LABEL_VERSION whenever the classifier prompt (groq.ts) or the text sent to it
 * (extract.ts) changes in a way that changes labels. Full labels made under an older
 * version are stale: classify makes a new one, and keeps serving the old one only when it
 * can't (page unreadable, daily allowance used up).
 *   1: P2 prompt.
 *   2: intent rules decide by what the page is for, with worked examples; block-level
 *      text spacing in extraction (2026-12-20).
 */
export const LABEL_VERSION = 2

/** Example labels and quick labels never go stale; a full label is current at this version. */
export function isCurrentLabel(label: Label): boolean {
  if (label.label_type === "quick" || exampleLabel(label.url)) return true
  return (label.label_version ?? 1) === LABEL_VERSION
}

export function labelKey(url: string): string {
  // Blobs decodes %-escapes in keys, so the path is base64url-encoded to round-trip intact.
  return `${domainOf(url)}/${Buffer.from(pathOf(url)).toString("base64url")}`
}

function exampleLabel(url: string): Label | null {
  const example = EXAMPLES.find((e) => e.domain === domainOf(url))
  if (!example) return null
  return example.full.find((l) => l.url === url) ?? example.quick.find((l) => l.url === url) ?? null
}

const g = globalThis as typeof globalThis & { __ciLabels?: Map<string, Label> }
export const memoryLabels: Map<string, Label> = (g.__ciLabels ??= new Map())

export async function getLabel(url: string, store: KV = kv("labels")): Promise<Label | null> {
  const example = exampleLabel(url)
  if (example) return example
  const inMemory = memoryLabels.get(url)
  if (inMemory) return inMemory
  const row = await store.get<Label>(labelKey(url))
  if (row?.data.label_type === "full") memoryLabels.set(url, row.data)
  return row?.data ?? null
}

/** Store a label; returns false when a full label already exists and this one is quick. */
export async function putLabel(label: Label, store: KV = kv("labels")): Promise<boolean> {
  if (label.label_type === "quick") {
    const current = await store.get<Label>(labelKey(label.url))
    if (current?.data.label_type === "full") return false
  }
  await store.set(labelKey(label.url), label)
  if (label.label_type === "full") memoryLabels.set(label.url, label)
  return true
}

export async function listSiteLabels(domain: string, store: KV = kv("labels")): Promise<Label[]> {
  const keys = await store.list(`${domain}/`)
  const rows = await Promise.all(keys.map((k) => store.get<Label>(k)))
  return rows.flatMap((r) => (r ? [r.data] : []))
}
