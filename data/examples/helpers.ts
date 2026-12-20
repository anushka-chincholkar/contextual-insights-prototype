import type { Intent, Label, Sentiment, Suitability } from "@/lib/types"

/*
 * Builders for the pre-computed example sites (PRD §4: example sites never call the classifier).
 * Labels are written by hand to look like the classifier's output for plausible UK pages.
 */

export type ReportSectionInput = {
  section: string
  topic: string
  pageviews: number
  idlessShare: number
  controlRpm: number
  upliftPct: number
  action: string
}

export type ExampleSite = {
  domain: string
  /** Text on the example chip on screen 1. */
  chip: string
  startUrl: string
  found: number
  full: Label[]
  quick: Label[]
  pool: { quick: Label; full: Label }[]
  estimatedUplift: { low: number; high: number }
  report: ReportSectionInput[]
}

type Extra = {
  secondary?: string[]
  sentiment?: Sentiment
  suitability?: Suitability
}

function sectionOf(path: string) {
  const first = path.split("/").filter(Boolean)[0]
  return first ? `/${first}` : "/"
}

export function makeBuilders(domain: string) {
  const urlFor = (path: string) => `https://www.${domain}${path}`

  function full(
    path: string,
    title: string,
    topic: string,
    intent: Intent,
    confidence: number,
    keywords: string[],
    extra: Extra = {}
  ): Label {
    return {
      url: urlFor(path),
      title,
      section: sectionOf(path),
      label_type: "full",
      primary_topic: topic,
      secondary_topics: extra.secondary ?? [],
      keywords,
      intent_stage: intent,
      sentiment: extra.sentiment ?? "neutral",
      suitability: extra.suitability ?? "safe",
      confidence,
      language: "en",
    }
  }

  function quick(
    path: string,
    title: string,
    topic: string,
    intent: Intent,
    confidence: number,
    keywords: string[],
    extra: Extra = {}
  ): Label {
    return { ...full(path, title, topic, intent, confidence, keywords, extra), label_type: "quick" }
  }

  return { full, quick }
}
