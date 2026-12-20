import { categoryFor, splitTopic, topicLeaf } from "@/data/categories"
import { DEALS, matchDeal } from "@/lib/deals"
import { baseCpm, upliftFactor } from "@/lib/price"
import { buildReport, type ReportSectionInput } from "@/lib/report"
import { between, seeded } from "@/lib/seed"
import type { Deal, Label, Report } from "@/lib/types"

/*
 * Revenue simulation for the content value report (PRD §6, Plan §6 simulate.ts, D9, D10).
 * Deterministic: everything random is seeded by domain + section, or by URL.
 *   - per page: control CPM = the category's base ID-less CPM (±3% by URL); contextual CPM =
 *     control × the D9 uplift; identified = control ÷ 0.6 (lib/report.ts);
 *   - RPM = CPM × 3 ads × fill rate (0.75 ±3%, D10);
 *   - per section: pageviews 40k to 700k over 30 days, ID-less share 45% to 60%;
 *   - one suggested action per section, the first rule that applies.
 * Restricted pages carry no ads, so they're left out.
 */
export const ADS_PER_PAGE = 3
export const FILL_RATE = 0.75

const round2 = (n: number) => Math.round(n * 100) / 100
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length

/** The deal a topic belongs to: by subcategory, or for a parent-only topic, the first deal under it. */
export function dealForTopic(topic: string): Deal | null {
  const leaf = topicLeaf(topic)
  const direct = DEALS.find((d) => d.topics.includes(leaf))
  if (direct) return direct
  const { parent, sub } = splitTopic(topic)
  if (sub) return null
  const subs = categoryFor(parent).subs
  return DEALS.find((d) => d.topics.some((t) => subs.includes(t))) ?? null
}

export function sectionAction(labels: Label[]): string {
  const deals = labels.map((l) => dealForTopic(l.primary_topic)).filter((d): d is Deal => d !== null)
  const matched = labels.map((l) => matchDeal(l)).find((m) => m.matched)
  const hasQuick = labels.some((l) => l.label_type === "quick")
  if (deals.length > 0 && hasQuick && !matched) return `Eligible for the ${deals[0].name} deal once fully labelled`
  if (matched?.matched) return `Eligible for the ${matched.deal.name} deal`
  if (labels.filter((l) => l.intent_stage === "researching").length / labels.length > 0.5)
    return "Mostly researching-stage pages: add buying guides"
  if (mean(labels.map((l) => l.confidence)) < 0.6) return "Labels are uncertain here: add clearer titles and descriptions"
  return "Add comparison and buying content to lift reader intent"
}

/** The most common topic in a section, by its most specific name; ties go to the first seen. */
function sectionTopic(labels: Label[]): string {
  const counts = new Map<string, number>()
  for (const l of labels) counts.set(topicLeaf(l.primary_topic), (counts.get(topicLeaf(l.primary_topic)) ?? 0) + 1)
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0]
}

export function simulateSections(domain: string, labels: Label[]): ReportSectionInput[] {
  const bySection = new Map<string, Label[]>()
  for (const l of labels) {
    if (l.suitability === "restricted") continue
    bySection.set(l.section, [...(bySection.get(l.section) ?? []), l])
  }
  return [...bySection.entries()].map(([section, rows]) => {
    const rand = seeded(`${domain}${section}`)
    const pageviews = Math.round(between(rand, 40_000, 700_000) / 100) * 100
    const idlessShare = round2(between(rand, 0.45, 0.6))
    const fill = FILL_RATE * (1 + between(rand, -0.03, 0.03))
    const control = mean(rows.map((l) => baseCpm(l)))
    const contextual = mean(rows.map((l) => baseCpm(l) * upliftFactor(l, matchDeal(l).matched)))
    const controlRpm = round2(control * ADS_PER_PAGE * fill)
    return {
      section,
      topic: sectionTopic(rows),
      pageviews,
      idlessShare,
      controlRpm,
      upliftPct: Math.round((contextual / control - 1) * 1000) / 10,
      action: sectionAction(rows),
    }
  })
}

/** null when there's nothing to report on (no labelled pages that can carry ads). */
export function simulateReport(domain: string, labels: Label[]): Report | null {
  const inputs = simulateSections(domain, labels)
  return inputs.length === 0 ? null : buildReport(domain, inputs)
}
