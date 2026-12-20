import { describe, expect, it } from "vitest"
import { cleanUrl, cleanUrlDetailed, domainOf, isWebAddress, pathOf, sectionOf } from "@/lib/url"

describe("isWebAddress", () => {
  it("accepts full http and https addresses", () => {
    expect(isWebAddress("https://www.example.co.uk")).toBe(true)
    expect(isWebAddress("  http://example.com/page ")).toBe(true)
  })
  it("rejects bare hosts, other schemes and undotted hosts", () => {
    expect(isWebAddress("example.com")).toBe(false)
    expect(isWebAddress("ftp://example.com")).toBe(false)
    expect(isWebAddress("https://localhost")).toBe(false)
    expect(isWebAddress("")).toBe(false)
  })
})

describe("cleanUrl", () => {
  it("removes tracking parameters and reports them", () => {
    const r = cleanUrlDetailed("https://www.example.com/a?utm_source=x&id=3&fbclid=y")
    expect(r.url).toBe("https://www.example.com/a?id=3")
    expect(r.removedParams).toEqual(["utm_source", "fbclid"])
  })
  it("drops a bare ? when every parameter goes", () => {
    expect(cleanUrl("https://example.com/a?utm_medium=email")).toBe("https://example.com/a")
  })
  it("merges trailing slashes, hashes, AMP variants and host case", () => {
    expect(cleanUrl("https://Example.com/a/")).toBe("https://example.com/a")
    expect(cleanUrl("https://example.com/a#top")).toBe("https://example.com/a")
    expect(cleanUrl("https://amp.example.com/a/amp")).toBe("https://example.com/a")
    expect(cleanUrl("https://example.com/a.amp")).toBe("https://example.com/a")
  })
  it("keeps the homepage without a trailing slash", () => {
    expect(cleanUrl("https://example.com/")).toBe("https://example.com")
  })
})

describe("domain, path and section", () => {
  it("strips www from the site key", () => {
    expect(domainOf("https://WWW.Example.com/x")).toBe("example.com")
  })
  it("returns the path with its query", () => {
    expect(pathOf("https://example.com/a/b?x=1")).toBe("/a/b?x=1")
  })
  it("takes the first path segment as the section", () => {
    expect(sectionOf("/kitchens/best-hobs")).toBe("/kitchens")
    expect(sectionOf("/")).toBe("/")
    expect(sectionOf("/news?id=2")).toBe("/news")
  })
})
