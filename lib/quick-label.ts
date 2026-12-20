import { pathOf, sectionOf } from "@/lib/url"
import type { Intent, Label } from "@/lib/types"

/*
 * Quick labels from the address and title alone (PRD F4, Plan D11). P2 version: intent from
 * cue words and keywords from the slug, topic "Other". P5 adds the topic dictionary (D24),
 * so quick labels gain parent categories and sensitivity rules.
 */
const CUES: [RegExp, Intent][] = [
  [/\b(buy|price|prices|cost|costs|deal|deals|cheap|cheapest|quote|quotes|offer|sale|discount)\b/, "ready_to_buy"],
  [/\b(best|vs|versus|review|reviews|compare|compared|comparison|top|alternatives)\b/, "comparing"],
  [/\b(how|guide|ideas|tips|explained|what|why|when|beginners)\b/, "researching"],
]

const STOP = new Set(["the", "a", "an", "and", "or", "of", "to", "in", "for", "on", "with", "your", "how", "what", "why", "is", "are", "vs", "best", "guide", "html", "htm", "php", "amp"])

export function intentFromText(text: string): Intent {
  const t = text.toLowerCase()
  for (const [re, intent] of CUES) if (re.test(t)) return intent
  return "unknown"
}

/** "kitchen-renovation-cost-guide" → "Kitchen renovation cost guide". */
export function titleFromSlug(url: string): string {
  const last = new URL(url).pathname.split("/").filter(Boolean).pop() ?? ""
  const words = decodeURIComponent(last).replace(/\.[a-z]{2,5}$/i, "").split(/[-_+]+/).filter(Boolean)
  if (words.length === 0) return new URL(url).hostname.replace(/^www\./, "")
  const text = words.join(" ")
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function quickLabel(url: string, title?: string): Label {
  const path = pathOf(url)
  const name = title?.trim() || titleFromSlug(url)
  const text = `${path.replace(/[/_-]+/g, " ")} ${name}`
  const keywords = [
    ...new Set(
      text
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length > 2 && !STOP.has(w) && !/^\d+$/.test(w))
    ),
  ].slice(0, 5)
  return {
    url,
    title: name,
    section: sectionOf(path),
    label_type: "quick",
    primary_topic: "Other",
    secondary_topics: [],
    keywords,
    intent_stage: intentFromText(text),
    sentiment: "neutral",
    suitability: "safe",
    confidence: 0.3,
    language: "en",
    created_at: Date.now(),
  }
}
