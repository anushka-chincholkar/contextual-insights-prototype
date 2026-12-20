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

// A storage call that hangs must not hold the request past Netlify's limit (D4).
const STORAGE_MS = 2500
function limited<T>(op: string, work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Blobs ${op} took over ${STORAGE_MS} ms`)), STORAGE_MS)
  })
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer))
}

class BlobsKV implements KV {
  constructor(private store: ReturnType<typeof getStore>) {}

  async get<T>(key: string) {
    const row = await limited("get", this.store.getWithMetadata(key, { type: "json" }))
    return row ? { data: row.data as T, etag: row.etag ?? "" } : null
  }
  async set(key: string, value: unknown, options: WriteOptions = {}) {
    const write = options.onlyIfNew
      ? this.store.setJSON(key, value, { onlyIfNew: true })
      : options.onlyIfMatch !== undefined
        ? this.store.setJSON(key, value, { onlyIfMatch: options.onlyIfMatch })
        : this.store.setJSON(key, value)
    const result = await limited("set", write)
    return { modified: result.modified }
  }
  async list(prefix: string) {
    const { blobs } = await limited("list", this.store.list({ prefix }))
    return blobs.map((b) => b.key)
  }
  async delete(key: string) {
    await limited("delete", this.store.delete(key))
  }
}

/*
 * Netlify Blobs 11.1.15 never settles a read of a missing key on Netlify's runtime: the 404
 * arrives in ~50 ms, then get()/getWithMetadata() hang (seen on a draft deploy, 2026-12-20).
 * Reading the 404 body here and handing the library an empty 404 makes it return null.
 */
export const drainingFetch: typeof fetch = async (input, init) => {
  const res = await fetch(input, init)
  if (res.status !== 404) return res
  await res.text().catch(() => "")
  return new Response(null, { status: 404, statusText: res.statusText, headers: res.headers })
}

type Registry = { stores: Map<StoreName, KV>; warned: boolean }
const g = globalThis as typeof globalThis & { __ciKv?: Registry }
const registry: Registry = (g.__ciKv ??= { stores: new Map(), warned: false })

export function kv(name: StoreName): KV {
  const existing = registry.stores.get(name)
  if (existing) return existing
  let store: KV
  try {
    store = new BlobsKV(getStore({ name, consistency: "strong", fetch: drainingFetch }))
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
