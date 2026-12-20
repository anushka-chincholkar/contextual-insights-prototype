/*
 * URL cleaning (PRD F3, Plan §6). Tracking parameters removed, trailing slashes and AMP
 * variants merged, host lowercased. Shared by the browser and the server; the server-only
 * safety checks are in lib/server/url-safety.ts.
 */

const TRACKING_PARAMS = /^(utm_.+|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|ref|amp)$/i

export const INVALID_URL_MESSAGE = "Enter a full web address, starting with https://"

/** True for a full http or https address with a dotted host. */
export function isWebAddress(input: string): boolean {
  try {
    const url = new URL(input.trim())
    return (url.protocol === "https:" || url.protocol === "http:") && url.hostname.includes(".")
  } catch {
    return false
  }
}

export type CleanResult = { url: string; removedParams: string[] }

export function cleanUrlDetailed(input: string): CleanResult {
  const url = new URL(input.trim())
  url.hash = ""
  url.hostname = url.hostname.toLowerCase()
  if (url.hostname.startsWith("amp.")) url.hostname = url.hostname.slice(4)

  const removedParams: string[] = []
  for (const key of [...url.searchParams.keys()]) {
    if (TRACKING_PARAMS.test(key)) {
      url.searchParams.delete(key)
      removedParams.push(key)
    }
  }

  let path = url.pathname.replace(/\/amp\/?$/i, "/").replace(/\.amp$/i, "")
  if (path.length > 1) path = path.replace(/\/+$/, "")
  url.pathname = path || "/"

  let out = url.toString()
  // URL.toString() keeps a bare "?" when every parameter was removed.
  if (out.endsWith("?")) out = out.slice(0, -1)
  if (url.pathname === "/" && !url.search) out = out.replace(/\/$/, "")
  return { url: out, removedParams }
}

export function cleanUrl(input: string): string {
  return cleanUrlDetailed(input).url
}

/** The site key: lowercased host without "www." */
export function domainOf(input: string): string {
  return new URL(input.trim()).hostname.toLowerCase().replace(/^www\./, "")
}

export function pathOf(input: string): string {
  const url = new URL(input)
  return url.pathname + url.search
}

export function sectionOf(path: string): string {
  const first = path.split("?")[0].split("/").filter(Boolean)[0]
  return first ? `/${first}` : "/"
}

