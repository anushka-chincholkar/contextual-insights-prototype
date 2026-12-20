import { getStore } from "@netlify/blobs"

/*
 * A small key-value interface over Netlify Blobs (Plan §3.2), with strong consistency so the
 * next request sees the last write (D6). Without a Blobs environment (next dev, Vitest) it
 * falls back to an in-memory store kept on globalThis, so it survives hot reloads.
 * Conditional writes (onlyIfNew / onlyIfMatch) back the rate limiter's slot claim (D5).
 */
export type Entry<T> = { data: T; etag: string }
export type WriteOptions = { onlyIfNew?: boolean; onlyIfMatch?: string }

export interface KV {
  get<T>(key: string): Promise<Entry<T> | null>
  set(key: string, value: unknown, options?: WriteOptions): Promise<{ modified: boolean }>
  list(prefix: string): Promise<string[]>
  delete(key: string): Promise<void>
}

export type StoreName = "labels" | "sites" | "budget" | "visitors"

class MemoryKV implements KV {
  private rows = new Map<string, Entry<unknown>>()
  private version = 0

  async get<T>(key: string) {
    const row = this.rows.get(key)
    return row ? { data: structuredClone(row.data) as T, etag: row.etag } : null
  }
  async set(key: string, value: unknown, options: WriteOptions = {}) {
    const current = this.rows.get(key)
    if (options.onlyIfNew && current) return { modified: false }
    if (options.onlyIfMatch !== undefined && current?.etag !== options.onlyIfMatch) return { modified: false }
    this.rows.set(key, { data: structuredClone(value), etag: `m${++this.version}` })
    return { modified: true }
  }
  async list(prefix: string) {
    return [...this.rows.keys()].filter((k) => k.startsWith(prefix))
  }
  async delete(key: string) {
    this.rows.delete(key)
  }
}

class BlobsKV implements KV {
  constructor(private store: ReturnType<typeof getStore>) {}

  async get<T>(key: string) {
    const row = await this.store.getWithMetadata(key, { type: "json" })
    return row ? { data: row.data as T, etag: row.etag ?? "" } : null
  }
  async set(key: string, value: unknown, options: WriteOptions = {}) {
    const result = options.onlyIfNew
      ? await this.store.setJSON(key, value, { onlyIfNew: true })
      : options.onlyIfMatch !== undefined
        ? await this.store.setJSON(key, value, { onlyIfMatch: options.onlyIfMatch })
        : await this.store.setJSON(key, value)
    return { modified: result.modified }
  }
  async list(prefix: string) {
    const { blobs } = await this.store.list({ prefix })
    return blobs.map((b) => b.key)
  }
  async delete(key: string) {
    await this.store.delete(key)
  }
}

type Registry = { stores: Map<StoreName, KV>; warned: boolean }
const g = globalThis as typeof globalThis & { __ciKv?: Registry }
const registry: Registry = (g.__ciKv ??= { stores: new Map(), warned: false })

export function kv(name: StoreName): KV {
  const existing = registry.stores.get(name)
  if (existing) return existing
  let store: KV
  try {
    store = new BlobsKV(getStore({ name, consistency: "strong" }))
  } catch {
    if (!registry.warned) {
      console.info("[kv] No Netlify Blobs environment; using in-memory stores for this process.")
      registry.warned = true
    }
    store = new MemoryKV()
  }
  registry.stores.set(name, store)
  return store
}

/** Tests only: fresh in-memory stores. */
export function resetMemoryStores() {
  registry.stores.clear()
  for (const name of ["labels", "sites", "budget", "visitors"] as StoreName[]) registry.stores.set(name, new MemoryKV())
}
