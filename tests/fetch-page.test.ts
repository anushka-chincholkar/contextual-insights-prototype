import { describe, expect, it } from "vitest"
import { fetchPage, looksLikeBotWall } from "@/lib/server/fetch-page"

const publicDns = async () => ["93.184.216.34"]
const html = (body: string, init: ResponseInit = {}) =>
  new Response(body, { status: 200, headers: { "content-type": "text/html; charset=utf-8" }, ...init })

describe("fetchPage", () => {
  it("returns the HTML of a normal page", async () => {
    const r = await fetchPage("https://example.com/a", 1000, { fetch: async () => html("<title>Hi</title>"), resolve: publicDns })
    expect(r).toMatchObject({ ok: true, html: "<title>Hi</title>" })
  })

  it("refuses a host that resolves to a private address", async () => {
    const r = await fetchPage("https://intranet.example.com/", 1000, { fetch: async () => html("x"), resolve: async () => ["10.0.0.5"] })
    expect(r).toMatchObject({ ok: false, kind: "unsafe" })
  })

  it("re-checks every redirect hop", async () => {
    const fetcher = async (url: string | URL | Request) =>
      String(url).includes("start") ? new Response(null, { status: 302, headers: { location: "http://127.0.0.1/admin" } }) : html("secret")
    const r = await fetchPage("https://example.com/start", 1000, { fetch: fetcher as typeof fetch, resolve: publicDns })
    expect(r).toMatchObject({ ok: false, kind: "unsafe" })
  })

  it("stops after three redirects", async () => {
    let n = 0
    const fetcher = async () => new Response(null, { status: 301, headers: { location: `/hop-${++n}` } })
    const r = await fetchPage("https://example.com/", 1000, { fetch: fetcher as typeof fetch, resolve: publicDns })
    expect(r).toMatchObject({ ok: false, kind: "unreachable", detail: "Too many redirects" })
  })

  it.each([
    [403, "blocked"],
    [429, "blocked"],
    [404, "not_found"],
    [500, "unreachable"],
  ])("maps HTTP %i to %s", async (status, kind) => {
    const r = await fetchPage("https://example.com/", 1000, { fetch: async () => html("no", { status }), resolve: publicDns })
    expect(r).toMatchObject({ ok: false, kind })
  })

  it("refuses non-HTML content", async () => {
    const r = await fetchPage("https://example.com/file.pdf", 1000, {
      fetch: async () => new Response("%PDF", { headers: { "content-type": "application/pdf" } }),
      resolve: publicDns,
    })
    expect(r).toMatchObject({ ok: false, kind: "not_html" })
  })

  it("stops reading past 2 MB", async () => {
    const big = "a".repeat(2 * 1024 * 1024 + 10)
    const r = await fetchPage("https://example.com/", 1000, { fetch: async () => html(big), resolve: publicDns })
    expect(r).toMatchObject({ ok: false, kind: "too_large" })
  })

  it("times out", async () => {
    const slow = (_: unknown, init?: RequestInit) =>
      new Promise<Response>((_, reject) => init?.signal?.addEventListener("abort", () => reject(new Error("aborted"))))
    const r = await fetchPage("https://example.com/", 30, { fetch: slow as typeof fetch, resolve: publicDns })
    expect(r).toMatchObject({ ok: false, kind: "timeout" })
  })

  it("treats a challenge page as blocked", async () => {
    expect(looksLikeBotWall("<html><title>Just a moment...</title>")).toBe(true)
    const r = await fetchPage("https://example.com/", 1000, { fetch: async () => html("<title>Just a moment...</title>"), resolve: publicDns })
    expect(r).toMatchObject({ ok: false, kind: "blocked" })
  })
})
