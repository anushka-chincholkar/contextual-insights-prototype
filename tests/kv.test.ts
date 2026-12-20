import { afterEach, describe, expect, it, vi } from "vitest"
import { labelKey } from "@/lib/server/cache"
import { drainingFetch } from "@/lib/server/kv"

afterEach(() => vi.unstubAllGlobals())

describe("drainingFetch", () => {
  it("replaces a 404 with an empty 404 after reading its body", async () => {
    const body = vi.fn(async () => "<Error>NoSuchKey</Error>")
    vi.stubGlobal("fetch", async () => ({ status: 404, statusText: "Not Found", headers: new Headers(), text: body }) as unknown as Response)
    const res = await drainingFetch("https://edge.example/site:labels/x")
    expect(res.status).toBe(404)
    expect(res.body).toBeNull()
    expect(body).toHaveBeenCalledOnce()
  })
  it("passes other responses through untouched", async () => {
    const original = new Response('{"a":1}', { status: 200 })
    vi.stubGlobal("fetch", async () => original)
    expect(await drainingFetch("https://edge.example/site:labels/x")).toBe(original)
  })
})

describe("labelKey", () => {
  it("keeps the path free of % escapes and slashes, so Blobs can't alter it", () => {
    const key = labelKey("https://hammer.example/kitchens/best-hobs%202026")
    expect(key.startsWith("hammer.example/")).toBe(true)
    expect(key.slice("hammer.example/".length)).toMatch(/^[A-Za-z0-9_-]+$/)
    expect(labelKey("https://a.example/x/y")).not.toBe(labelKey("https://a.example/x%2Fy"))
  })
})
