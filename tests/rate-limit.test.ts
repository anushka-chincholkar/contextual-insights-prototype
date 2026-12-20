import { beforeEach, describe, expect, it } from "vitest"
import { kv, resetMemoryStores } from "@/lib/server/kv"
import { activeModel, claimSlot, recordUsage, switchToFallback, usedToday } from "@/lib/server/rate-limit"

const limits = { dailyCap: 3, minSpacingMs: 6500, tpmBudget: 6500 }
const T0 = Date.UTC(2026, 11, 20, 10, 0, 0)

beforeEach(() => resetMemoryStores())

describe("claimSlot", () => {
  it("grants a slot, then asks the next caller to wait out the spacing", async () => {
    expect(await claimSlot(limits, T0)).toEqual({ ok: true })
    expect(await claimSlot(limits, T0 + 2000)).toEqual({ ok: false, wait: true, retryAfterMs: 4500 })
    expect(await claimSlot(limits, T0 + 6500)).toEqual({ ok: true })
  })

  it("stops at the daily cap and starts again the next UTC day", async () => {
    for (let i = 0; i < 3; i++) expect((await claimSlot(limits, T0 + i * 7000)).ok).toBe(true)
    expect(await claimSlot(limits, T0 + 30_000)).toEqual({ ok: false, budget: true })
    expect(await usedToday(T0)).toBe(3)
    expect((await claimSlot(limits, T0 + 24 * 3600_000)).ok).toBe(true)
  })

  it("holds new calls while the last minute's tokens are over budget", async () => {
    await claimSlot(limits, T0)
    await recordUsage(4000, T0)
    await claimSlot(limits, T0 + 7000)
    await recordUsage(3000, T0 + 7000)
    const r = await claimSlot(limits, T0 + 14_000)
    expect(r).toEqual({ ok: false, wait: true, retryAfterMs: 46_000 })
    expect((await claimSlot(limits, T0 + 61_000)).ok).toBe(true)
  })

  it("pauses when Groq reports almost no tokens left", async () => {
    await claimSlot(limits, T0)
    await recordUsage(500, T0, { remainingTokens: 900, resetTokensMs: 20_000 })
    expect(await claimSlot(limits, T0 + 7000)).toEqual({ ok: false, wait: true, retryAfterMs: 13_000 })
  })

  it("lets only one of two racing callers take the slot", async () => {
    const results = await Promise.all([claimSlot(limits, T0), claimSlot(limits, T0)])
    expect(results.filter((r) => r.ok)).toHaveLength(1)
  })
})

describe("model switch", () => {
  it("uses the fallback for the rest of the UTC day", async () => {
    expect(await activeModel("primary", T0)).toBe("primary")
    await switchToFallback("fallback", T0)
    expect(await activeModel("primary", T0 + 3600_000)).toBe("fallback")
    expect(await activeModel("primary", T0 + 24 * 3600_000)).toBe("primary")
    expect(kv("budget")).toBeDefined()
  })
})
