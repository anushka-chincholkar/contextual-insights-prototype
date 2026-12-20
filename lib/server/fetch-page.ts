import { lookup } from "node:dns/promises"
import { isIP } from "node:net"
import { checkUrlSafety, isPrivateAddress } from "@/lib/server/url-safety"

/*
 * Guarded page fetch (Plan §6 fetch-page.ts): DNS check against private ranges, manual
 * redirects (at most 3, each re-checked), a timeout, HTML only, and a 2 MB streaming cap.
 * Known limit: a DNS answer can change between the check and the connection (DNS rebinding).
 * That is accepted for the prototype (Plan §12).
 */
export const USER_AGENT = "ContextualInsightsPrototype/0.1 (+contextual targeting demo)"
const MAX_BYTES = 2 * 1024 * 1024
const MAX_REDIRECTS = 3

export type FetchErrorKind = "blocked" | "not_found" | "not_html" | "too_large" | "timeout" | "unsafe" | "unreachable"
export type FetchResult =
  | { ok: true; url: string; html: string; status: number }
  | { ok: false; kind: FetchErrorKind; detail: string }

/** What the caller will read: a web page (default), a sitemap, or robots.txt. */
export type Accept = "html" | "xml" | "text"

type Deps = {
  fetch?: typeof fetch
  resolve?: (host: string) => Promise<string[]>
  accept?: Accept
}

const ACCEPT_HEADER: Record<Accept, string> = {
  html: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.1",
  xml: "application/xml,text/xml;q=0.9,*/*;q=0.1",
  text: "text/plain,*/*;q=0.1",
}
const TYPE_OK: Record<Accept, RegExp> = {
  html: /text\/html|application\/xhtml\+xml/i,
  // Many servers send sitemaps as text/plain or with no useful type.
  xml: /xml|text\/plain|application\/octet-stream/i,
  text: /text\//i,
}

async function resolveAll(host: string): Promise<string[]> {
  const rows = await lookup(host, { all: true, verbatim: true })
  return rows.map((r) => r.address)
}

/** Bot walls that answer 200 with a challenge page instead of the article. */
export function looksLikeBotWall(html: string): boolean {
  const head = html.slice(0, 20_000).toLowerCase()
  return (
    /<title>\s*(just a moment|attention required|access denied|are you a robot|please verify)/.test(head) ||
    head.includes("cf-chl-") ||
    head.includes("_incapsula_resource") ||
    head.includes("px-captcha")
  )
}

async function readCapped(res: Response, signal: AbortSignal): Promise<string | null> {
  if (!res.body) return ""
  const reader = res.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  while (true) {
    if (signal.aborted) throw signal.reason
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > MAX_BYTES) {
      await reader.cancel()
      return null
    }
    chunks.push(value)
  }
  const all = new Uint8Array(size)
  let offset = 0
  for (const c of chunks) {
    all.set(c, offset)
    offset += c.byteLength
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(all)
}

export async function fetchPage(input: string, timeoutMs: number, deps: Deps = {}): Promise<FetchResult> {
  const doFetch = deps.fetch ?? fetch
  const resolve = deps.resolve ?? resolveAll
  const accept = deps.accept ?? "html"
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(new Error("timeout")), timeoutMs)

  try {
    let current = input
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const check = checkUrlSafety(current)
      if (!check.ok) return { ok: false, kind: "unsafe", detail: check.message }
      const host = check.url.hostname.replace(/^\[|\]$/g, "")
      if (!isIP(host)) {
        let addresses: string[]
        try {
          addresses = await resolve(host)
        } catch {
          return { ok: false, kind: "unreachable", detail: `Couldn't find ${host}` }
        }
        if (addresses.length === 0 || addresses.some(isPrivateAddress))
          return { ok: false, kind: "unsafe", detail: "That address points to a private network" }
      }

      const res = await doFetch(check.url, {
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "user-agent": USER_AGENT,
          accept: ACCEPT_HEADER[accept],
          "accept-language": "en-GB,en;q=0.8",
        },
      })

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get("location")
        if (!location) return { ok: false, kind: "unreachable", detail: `Redirect without a location (${res.status})` }
        current = new URL(location, check.url).toString()
        continue
      }
      if ([401, 403, 429, 451].includes(res.status)) return { ok: false, kind: "blocked", detail: `HTTP ${res.status}` }
      if (res.status === 404 || res.status === 410) return { ok: false, kind: "not_found", detail: `HTTP ${res.status}` }
      if (!res.ok) return { ok: false, kind: "unreachable", detail: `HTTP ${res.status}` }

      const type = res.headers.get("content-type") ?? ""
      if (!TYPE_OK[accept].test(type)) return { ok: false, kind: "not_html", detail: type || "no content type" }
      const length = Number(res.headers.get("content-length") ?? 0)
      if (length > MAX_BYTES) return { ok: false, kind: "too_large", detail: `${length} bytes` }

      const html = await readCapped(res, controller.signal)
      if (html === null) return { ok: false, kind: "too_large", detail: "over 2 MB" }
      if (looksLikeBotWall(html)) return { ok: false, kind: "blocked", detail: "bot check page" }
      if (accept === "xml" && /^\s*<!doctype html|^\s*<html/i.test(html)) return { ok: false, kind: "not_html", detail: "HTML instead of a sitemap" }
      return { ok: true, url: check.url.toString(), html, status: res.status }
    }
    return { ok: false, kind: "unreachable", detail: "Too many redirects" }
  } catch (error) {
    if (controller.signal.aborted) return { ok: false, kind: "timeout", detail: `No answer within ${timeoutMs} ms` }
    return { ok: false, kind: "unreachable", detail: error instanceof Error ? error.message : "fetch failed" }
  } finally {
    clearTimeout(timer)
  }
}
