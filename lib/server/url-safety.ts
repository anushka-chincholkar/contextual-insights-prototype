import { isIP } from "node:net"
import { INVALID_URL_MESSAGE, isWebAddress } from "@/lib/url"

/*
 * Server-only address checks (Plan §6, url.ts validation). checkUrlSafety() refuses addresses
 * the server must never fetch; fetch-page.ts repeats isPrivateAddress() after DNS resolution
 * and on every redirect hop.
 */
/** True for loopback, private, link-local, CGNAT, multicast and other non-public addresses. */
export function isPrivateAddress(ip: string): boolean {
  const v = isIP(ip)
  if (v === 4) {
    const [a, b] = ip.split(".").map(Number)
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224
    )
  }
  if (v === 6) {
    const x = ip.toLowerCase().replace(/^\[|\]$/g, "")
    if (x === "::" || x === "::1") return true
    const mapped = x.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)
    if (mapped) return isPrivateAddress(mapped[1])
    return /^(fc|fd|fe8|fe9|fea|feb|ff)/.test(x)
  }
  return false
}

export type UrlCheck = { ok: true; url: URL } | { ok: false; message: string }

/** Rules from Plan §6: http(s) on ports 80/443, no credentials, no local or private hosts. */
export function checkUrlSafety(input: string): UrlCheck {
  let url: URL
  try {
    url = new URL(input.trim())
  } catch {
    return { ok: false, message: INVALID_URL_MESSAGE }
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return { ok: false, message: INVALID_URL_MESSAGE }
  // Local and private hosts get a clear refusal, before the "full address" rule would catch them.
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "")
  const refuse = { ok: false as const, message: "We can't analyse that address. Try a public page on your site." }
  if (url.username || url.password) return refuse
  if (url.port && url.port !== "80" && url.port !== "443") return refuse
  if (host === "localhost" || /\.(localhost|local|internal|lan|home\.arpa)$/.test(host)) return refuse
  if (isIP(host) && isPrivateAddress(host)) return refuse
  if (!isWebAddress(input)) return { ok: false, message: INVALID_URL_MESSAGE }
  return { ok: true, url }
}
