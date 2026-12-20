import type { Report, ReportSection, ReportTopic } from "@/lib/types"

/*
 * The content value report from per-section figures (PRD F5, §6): identified RPM = control ÷ 0.6,
 * and underpriced sections rank by ID-less pageviews × (identified RPM − contextual ID-less RPM).
 * The per-section figures come from lib/simulate.ts.
 */
export const IDENTIFIED_DISCOUNT = 0.6

export type ReportSectionInput = {
  section: string
  topic: string
  pageviews: number
  idlessShare: number
  controlRpm: number
  upliftPct: number
  action: string
}
const round2 = (n: number) => Math.round(n * 100) / 100

export function buildReport(domain: string, inputs: ReportSectionInput[]): Report {
  const sections: ReportSection[] = inputs.map((s) => {
    const contextualRpm = round2(s.controlRpm * (1 + s.upliftPct / 100))
    const identifiedRpm = round2(s.controlRpm / IDENTIFIED_DISCOUNT)
    const gap = round2(identifiedRpm - contextualRpm)
    return {
      section: s.section,
      topic: s.topic,
      pageviews: s.pageviews,
      idlessShare: s.idlessShare,
      contextualRpm,
      controlRpm: s.controlRpm,
      identifiedRpm,
      gap,
      opportunity: (s.pageviews * s.idlessShare * gap) / 1000,
      underpriced: false,
      action: s.action,
    }
  })

  const ranked = [...sections].sort((a, b) => b.opportunity - a.opportunity).slice(0, 3)
  for (const s of ranked) s.underpriced = true

  const idlessViews = sections.reduce((sum, s) => sum + s.pageviews * s.idlessShare, 0)
  const totalViews = sections.reduce((sum, s) => sum + s.pageviews, 0)
  const weighted = (pick: (s: ReportSection) => number) =>
    sections.reduce((sum, s) => sum + pick(s) * s.pageviews * s.idlessShare, 0) / idlessViews
  const idlessRpm = weighted((s) => s.contextualRpm)
  const controlRpm = weighted((s) => s.controlRpm)

  const byTopic = new Map<string, ReportSection[]>()
  for (const s of sections) byTopic.set(s.topic, [...(byTopic.get(s.topic) ?? []), s])
  const topics: ReportTopic[] = [...byTopic.entries()]
    .map(([topic, rows]) => {
      const views = rows.reduce((sum, r) => sum + r.pageviews, 0)
      const idless = rows.reduce((sum, r) => sum + r.pageviews * r.idlessShare, 0)
      const avg = (pick: (r: ReportSection) => number) =>
        rows.reduce((sum, r) => sum + pick(r) * r.pageviews * r.idlessShare, 0) / idless
      const ctx = avg((r) => r.contextualRpm)
      const ctl = avg((r) => r.controlRpm)
      return {
        topic,
        pageviews: views,
        idlessRpm: ctx,
        identifiedRpm: avg((r) => r.identifiedRpm),
        upliftPct: (ctx / ctl - 1) * 100,
      }
    })
    .sort((a, b) => b.pageviews - a.pageviews)

  return {
    domain,
    kpis: {
      idlessRpm,
      idlessRpmChange: idlessRpm - controlRpm,
      upliftPct: (idlessRpm / controlRpm - 1) * 100,
      idlessSharePct: (idlessViews / totalViews) * 100,
      underpricedCount: ranked.length,
    },
    sections: [...sections].sort((a, b) => b.pageviews - a.pageviews),
    topics,
    underpriced: ranked,
  }
}
