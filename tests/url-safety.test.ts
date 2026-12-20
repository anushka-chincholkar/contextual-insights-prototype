import { describe, expect, it } from "vitest"
import { checkUrlSafety, isPrivateAddress } from "@/lib/server/url-safety"

describe("isPrivateAddress", () => {
  it.each(["127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "fd00::1", "fe80::1", "::ffff:10.0.0.1"])(
    "%s is private",
    (ip) => expect(isPrivateAddress(ip)).toBe(true)
  )
  it.each(["8.8.8.8", "172.32.0.1", "151.101.1.1", "2a00:1450:4009::1"])("%s is public", (ip) => expect(isPrivateAddress(ip)).toBe(false))
})

describe("checkUrlSafety", () => {
  it("accepts ordinary public pages", () => {
    expect(checkUrlSafety("https://www.example.co.uk/kitchens/hobs").ok).toBe(true)
    expect(checkUrlSafety("http://example.com:80/a").ok).toBe(true)
  })
  it.each([
    "https://localhost/x",
    "http://app.localhost/x",
    "http://printer.local/",
    "http://127.0.0.1/",
    "http://[::1]/",
    "http://169.254.169.254/latest/meta-data",
    "https://user:pass@example.com/",
    "https://example.com:8443/",
  ])("refuses %s", (url) => {
    const r = checkUrlSafety(url)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.message).toBe("We can't analyse that address. Try a public page on your site.")
  })
  it("gives the brief's copy for malformed input", () => {
    const r = checkUrlSafety("example.com/page")
    expect(r).toEqual({ ok: false, message: "Enter a full web address, starting with https://" })
  })
})
