import { describe, expect, it } from "vitest"
import { classifyWithGroq, parseDuration, SYSTEM_PROMPT, TOPICS, userPrompt } from "@/lib/server/groq"
import type { Extracted } from "@/lib/server/extract"

const page: Extracted = {
  title: "Best induction hobs",
  description: "",
  language: "en",
  headings: ["Best induction hobs"],
  text: "Induction hobs compared.",
  wordCount: 400,
  thin: false,
  links: [],
}
const good = {
  primary_topic: "Home & Garden > Home Improvement",
  secondary_topics: ["Food & Drink > Cooking Equipment", "Technology & Computing > Smart Home", "Travel > Destinations"],
  keywords: ["Induction Hob", "induction hob", "kitchen renovation", "hob buying guide"],
  intent_stage: "comparing",
  sentiment: "positive",
  suitability: "safe",
  confidence: 0.88,
}

function reply(content: unknown, init: ResponseInit = {}, headers: Record<string, string> = {}) {
  const body = { choices: [{ message: { content: typeof content === "string" ? content : JSON.stringify(content) } }], usage: { total_tokens: 1234 } }
  return async () => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json", ...headers }, ...init })
}
const call = (fetcher: () => Promise<Response>, timeoutMs = 5000) =>
  classifyWithGroq({ apiKey: "test", model: "openai/gpt-oss-20b", url: "https://x.example/a", page, timeoutMs, fetch: fetcher as typeof fetch })

describe("prompt", () => {
  it("lists every topic and fences the page content", () => {
    expect(TOPICS).toContain("Home & Garden > Home Improvement")
    expect(TOPICS).toContain("News & Politics")
    for (const t of TOPICS) expect(SYSTEM_PROMPT).toContain(`- ${t}`)
    expect(userPrompt("https://x.example/a", page)).toMatch(/^<page>\n[\s\S]*\n<\/page>$/)
    // Intent wording tested against real pages (2026-12-20): a purchase page is never researching.
    expect(SYSTEM_PROMPT).toContain("is never researching, even if it calls itself a guide or explainer")
    expect(SYSTEM_PROMPT).toMatch(/reviews of a single product or model/)
    expect(SYSTEM_PROMPT).toMatch(/"X vs Y" between products or options to buy/)
  })
})

describe("classifyWithGroq", () => {
  it("accepts a valid answer, de-duplicating keywords and capping secondary topics", async () => {
    const r = await call(reply(good, {}, { "x-ratelimit-remaining-tokens": "5000", "x-ratelimit-reset-tokens": "7.5s" }))
    expect(r.kind).toBe("ok")
    if (r.kind !== "ok") return
    expect(r.output.keywords).toEqual(["induction hob", "kitchen renovation", "hob buying guide"])
    expect(r.output.secondary_topics).toHaveLength(2)
    expect(r.tokens).toBe(1234)
    expect(r.remainingTokens).toBe(5000)
    expect(r.resetTokensMs).toBe(7500)
  })

  it("rejects a topic outside the list", async () => {
    const r = await call(reply({ ...good, primary_topic: "Sport > Football" }))
    expect(r.kind).toBe("invalid")
  })

  it("rejects text that isn't JSON", async () => {
    expect((await call(reply("Sure! Here is the label: ..."))).kind).toBe("invalid")
  })

  it("rejects quick-only intent and out-of-range confidence", async () => {
    expect((await call(reply({ ...good, intent_stage: "unknown" }))).kind).toBe("invalid")
    expect((await call(reply({ ...good, confidence: 1.4 }))).kind).toBe("invalid")
  })

  it("tells a short rate limit from a daily quota", async () => {
    const short = async () => new Response("Rate limit reached for tokens per minute (TPM)", { status: 429, headers: { "retry-after": "4" } })
    const daily = async () => new Response("Rate limit reached for requests per day (RPD)", { status: 429 })
    expect(await call(short)).toEqual({ kind: "rate_limited", retryAfterMs: 4000 })
    expect((await call(daily)).kind).toBe("daily_quota")
  })

  it("reports a timeout", async () => {
    const slow = (_: unknown, init?: RequestInit) =>
      new Promise<Response>((_, reject) => init?.signal?.addEventListener("abort", () => reject(new Error("aborted"))))
    expect((await call(slow as () => Promise<Response>, 600)).kind).toBe("timeout")
  })

  it("parses Groq duration headers", () => {
    expect(parseDuration("2m59.56s")).toBeCloseTo(179560)
    expect(parseDuration("120ms")).toBe(120)
    expect(parseDuration("3")).toBe(3000)
    expect(parseDuration(null)).toBeNull()
  })
})
