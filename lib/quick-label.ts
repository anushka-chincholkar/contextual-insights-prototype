import { DICTIONARY, RESTRICTED_TERMS, SENSITIVE_TERMS } from "@/data/quick-label-dictionary"
import { CATEGORIES } from "@/data/categories"
import { pathOf, sectionOf } from "@/lib/url"
import type { Intent, Label, Suitability } from "@/lib/types"

/*
 * Quick labels from the address, title and description alone (PRD F4, Plan §6, D11, D24).
 * Pure and deterministic: no fetch, no model.
 *   - topic: the parent with the most dictionary hits; "Parent > Sub" only when that sub has
 *     2 or more hits; "Other" with no hits;
 *   - confidence: 0.30 + 0.05 per hit, capped at 0.50;
 *   - intent from cue words (paying beats comparing beats researching), else unknown;
 *   - suitability: health always sensitive, credit and debt terms sensitive, adult terms restricted.
 */
const READY: RegExp[] = [
  /\b(buy|buying now|price|prices|pricing|cost|costs|deal|deals|cheap|cheapest|quote|quotes|offer|offers|sale|discount|discounts)\b/,
  /\b(lease|leasing|finance|financing|negotiate|negotiating|haggle|haggling|book|booking|where to buy|order)\b/,
]
const COMPARING: RegExp[] = [
  /\b(best|vs|versus|review|reviews|reviewed|compare|compared|comparison|comparisons|top \d+|top|alternatives|rated|ranked|ranking)\b/,
  /\b(buying guide|buyers guide|buyer s guide|which (?:\w+ )?should you buy|worth it|worth the money)\b/,
]
const RESEARCHING = /\b(how|guide|ideas|tips|explained|explainer|what|why|when|beginners|history|future|trends|news)\b/

const STOP = new Set(["the", "a", "an", "and", "or", "of", "to", "in", "for", "on", "with", "your", "how", "what", "why", "is", "are", "vs", "best", "guide", "html", "htm", "php", "amp", "www"])

const MIN_CONFIDENCE = 0.3
const PER_HIT = 0.05
const MAX_CONFIDENCE = 0.5

/** Lowercase words separated by single spaces, with padding so " term " matches whole words. */
function normalise(text: string): string {
  return ` ${text.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim()} `
}

/** Whole-word match, with an optional plural "s" or "es" on the last word. */
function hits(haystack: string, term: string): boolean {
  const t = normalise(term).trim()
  return haystack.includes(` ${t} `) || haystack.includes(` ${t}s `) || haystack.includes(` ${t}es `)
}

export function intentFromText(text: string): Intent {
  const t = normalise(text)
  if (READY.some((re) => re.test(t))) return "ready_to_buy"
  if (COMPARING.some((re) => re.test(t))) return "comparing"
  if (RESEARCHING.test(t)) return "researching"
  return "unknown"
}

export type TopicGuess = { topic: string; hits: number }

export function topicFromText(text: string): TopicGuess {
  const t = normalise(text)
  const parents = new Map<string, number>()
  const subs = new Map<string, number>()
  for (const entry of DICTIONARY) {
    const n = entry.terms.filter((term) => hits(t, term)).length
    if (n === 0) continue
    parents.set(entry.parent, (parents.get(entry.parent) ?? 0) + n)
    if (entry.sub) subs.set(`${entry.parent} > ${entry.sub}`, n)
  }
  if (parents.size === 0) return { topic: "Other", hits: 0 }
  // Most hits wins; ties go to the category listed first, so the answer is deterministic.
  const order = CATEGORIES.map((c) => c.parent)
  const [parent, total] = [...parents.entries()].sort((a, b) => b[1] - a[1] || order.indexOf(a[0]) - order.indexOf(b[0]))[0]
  const bestSub = [...subs.entries()].filter(([k]) => k.startsWith(`${parent} > `)).sort((a, b) => b[1] - a[1])[0]
  return { topic: bestSub && bestSub[1] >= 2 ? bestSub[0] : parent, hits: total }
}

export function suitabilityFromText(text: string, topic: string): Suitability {
  const t = normalise(text)
  if (RESTRICTED_TERMS.some((term) => hits(t, term))) return "restricted"
  if (topic.startsWith("Health & Fitness") || topic === "Personal Finance > Credit & Debt") return "sensitive"
  if (SENSITIVE_TERMS.some((term) => hits(t, term))) return "sensitive"
  return "safe"
}

/** "kitchen-renovation-cost-guide" → "Kitchen renovation cost guide". */
export function titleFromSlug(url: string): string {
  const last = new URL(url).pathname.split("/").filter(Boolean).pop() ?? ""
  const words = decodeURIComponent(last).replace(/\.[a-z]{2,5}$/i, "").split(/[-_+]+/).filter(Boolean)
  if (words.length === 0) return new URL(url).hostname.replace(/^www\./, "")
  const text = words.join(" ")
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function quickLabel(url: string, title?: string, meta?: string): Label {
  const path = pathOf(url)
  const name = title?.trim() || titleFromSlug(url)
  const text = `${decodeURIComponent(path).replace(/[/_.?=&-]+/g, " ")} ${name} ${meta ?? ""}`
  const keywords = [
    ...new Set(
      normalise(`${path.replace(/[/_-]+/g, " ")} ${name}`)
        .trim()
        .split(" ")
        .filter((w) => w.length > 2 && !STOP.has(w) && !/^\d+$/.test(w))
    ),
  ].slice(0, 5)
  const { topic, hits: count } = topicFromText(text)
  return {
    url,
    title: name,
    section: sectionOf(path),
    label_type: "quick",
    primary_topic: topic,
    secondary_topics: [],
    keywords,
    intent_stage: intentFromText(text),
    sentiment: "neutral",
    suitability: suitabilityFromText(text, topic),
    confidence: Math.round(Math.min(MAX_CONFIDENCE, MIN_CONFIDENCE + PER_HIT * count) * 100) / 100,
    language: "en",
    created_at: Date.now(),
  }
}
