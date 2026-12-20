import { categoryFor } from "@/data/categories"
import { matchDeal } from "@/lib/deals"
import { seeded, between } from "@/lib/seed"
import type { Intent, Label } from "@/lib/types"

/*
 * Simulated price for one impression (PRD §6 revenue model, with Plan D9's topic bonus):
 *   uplift = 1 + confidence × (topic 0.05 + intent bonus + deal bonus)
 * "Without context" is the category's base ID-less CPM with ±3% noise seeded by URL.
 */
export const TOPIC_BONUS = 0.05
export const DEAL_BONUS = 0.07
export const INTENT_BONUS: Record<Intent, number> = {
  researching: 0.03,
  comparing: 0.08,
  ready_to_buy: 0.12,
  unknown: 0,
}

export function upliftFactor(label: Label, dealEligible: boolean): number {
  return 1 + label.confidence * (TOPIC_BONUS + INTENT_BONUS[label.intent_stage] + (dealEligible ? DEAL_BONUS : 0))
}

export function baseCpm(label: Label): number {
  const noise = between(seeded(`cpm:${label.url}`), -0.03, 0.03)
  return categoryFor(label.primary_topic).baseCpm * (1 + noise)
}

export function priceForImpression(label: Label, dealEligible: boolean) {
  const without = baseCpm(label)
  return { without, with: without * upliftFactor(label, dealEligible) }
}

/** The overview's "Estimated ID-less uplift": 25th to 75th percentile of page uplift, rounded (Plan §6). */
export function estimateUpliftRange(labels: Label[]): { low: number; high: number } {
  const values = labels.map((l) => (upliftFactor(l, matchDeal(l).matched) - 1) * 100).sort((a, b) => a - b)
  if (values.length === 0) return { low: 0, high: 0 }
  const at = (p: number) => {
    const i = p * (values.length - 1)
    const lo = Math.floor(i)
    const hi = Math.ceil(i)
    return values[lo] + (values[hi] - values[lo]) * (i - lo)
  }
  return { low: Math.round(at(0.25)), high: Math.round(at(0.75)) }
}
