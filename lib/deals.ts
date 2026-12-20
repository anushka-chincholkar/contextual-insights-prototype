import dealsJson from "@/data/deals.json"
import { categoryFor, splitTopic, topicLeaf } from "@/data/categories"
import { confidence as fmtConfidence, intentLabel } from "@/lib/format"
import type { Deal, DealMatch, Label } from "@/lib/types"

/*
 * Deal matching (PRD F2 and §6, Plan §6). Matches on the primary topic only.
 * No-deal reasons are checked in order; the first that applies wins.
 */
export const DEALS = dealsJson as Deal[]
export const DEAL_CONFIDENCE_MIN = 0.7

export function matchDeal(label: Label): DealMatch {
  const { parent, sub } = splitTopic(label.primary_topic)
  const category = categoryFor(label.primary_topic)

  if (label.label_type === "quick") return { matched: false, reason: "No deal until the page is fully labelled" }
  if (label.language !== "en") return { matched: false, reason: "No deal: the pilot covers English only" }
  if (category.outsidePilot) return { matched: false, reason: "No matching deal: outside the pilot categories" }
  if (label.suitability === "restricted") return { matched: false, reason: "No deal: restricted content" }
  if (label.suitability === "sensitive" || sub === "Credit & Debt" || category.alwaysSensitive)
    return { matched: false, reason: "No deal: sensitive content" }
  if (label.confidence < DEAL_CONFIDENCE_MIN)
    return { matched: false, reason: `No deal: confidence below ${DEAL_CONFIDENCE_MIN}` }

  const deal = sub ? DEALS.find((d) => d.topics.includes(sub)) : undefined
  if (!deal) return { matched: false, reason: `No matching deal for ${sub ?? parent}` }
  if (deal.stages.length > 0 && !deal.stages.includes(label.intent_stage))
    return { matched: false, reason: `No deal: ${intentLabel(label.intent_stage).toLowerCase()}-stage page` }

  return {
    matched: true,
    deal,
    reason: `Matched because: ${topicLeaf(label.primary_topic)} · ${intentLabel(label.intent_stage)} · confidence ${fmtConfidence(label.confidence)}`,
  }
}
