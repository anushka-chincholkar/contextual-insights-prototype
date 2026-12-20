import { describe, expect, it } from "vitest"
import { confidence, count, duration, elapsed, gbp, pct, signedPct } from "@/lib/format"

describe("format", () => {
  it("formats money, counts and percentages per Brief §8", () => {
    expect(gbp(1.6)).toBe("£1.60")
    expect(count(214000)).toBe("214,000")
    expect(pct(8.44)).toBe("8.4%")
    expect(signedPct(9.1)).toBe("+9.1%")
    expect(signedPct(-2)).toBe("−2.0%")
    expect(confidence(0.7)).toBe("0.70")
  })
  it("formats durations by size", () => {
    expect(duration(2.14)).toBe("2.1 ms")
    expect(duration(0.043)).toBe("0.04 ms")
    expect(duration(84.4)).toBe("84 ms")
    expect(duration(6200)).toBe("6.2 s")
    expect(elapsed(1.5)).toBe("+1.5 ms")
  })
})
