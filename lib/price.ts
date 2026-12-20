import { categoryFor } from "@/data/categories"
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
