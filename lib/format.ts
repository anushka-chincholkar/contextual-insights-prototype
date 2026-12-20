/*
 * Brief §8, Numbers: one decimal for percentages ("8.4%"), two for money ("£1.62"),
 * milliseconds to one decimal ("2.1 ms"); thousands separated with commas.
 */

const thousands = new Intl.NumberFormat("en-GB")

export function gbp(value: number): string {
  return `£${value.toFixed(2)}`
}

export function count(value: number): string {
  return thousands.format(Math.round(value))
}

export function pct(value: number, digits = 1): string {
  return `${value.toFixed(digits)}%`
}

export function signedPct(value: number, digits = 1): string {
  const sign = value > 0 ? "+" : value < 0 ? "−" : ""
  return `${sign}${Math.abs(value).toFixed(digits)}%`
}

/** "2.1 ms"; whole milliseconds from 10 ms ("84 ms"); seconds from 1,000 ms ("6.2 s"). */
export function duration(ms: number): string {
  if (ms >= 1000) return `${(ms / 1000).toFixed(1)} s`
  if (ms >= 10) return `${Math.round(ms)} ms`
  // Measured in-memory steps can take a few hundredths of a millisecond.
  if (ms < 1) return `${ms.toFixed(2)} ms`
  return `${ms.toFixed(1)} ms`
}

/** Elapsed time on a timeline step: "+2.1 ms". */
export function elapsed(ms: number): string {
  return `+${duration(ms)}`
}

export function confidence(value: number): string {
  return value.toFixed(2)
}

const INTENT_LABELS = {
  researching: "Researching",
  comparing: "Comparing",
  ready_to_buy: "Ready to buy",
  unknown: "Unknown",
} as const

export function intentLabel(intent: keyof typeof INTENT_LABELS): string {
  return INTENT_LABELS[intent]
}
