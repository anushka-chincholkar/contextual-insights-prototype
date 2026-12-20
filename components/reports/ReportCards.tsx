import Link from "next/link"
import { ChevronRight, TriangleAlert } from "lucide-react"
import { Card, CardHeader, CardTitle } from "@/components/ui/card"
import { count, gbp, signedPct } from "@/lib/format"
import type { ReportSection, ReportTopic } from "@/lib/types"

/* Screen 4: "Most underpriced sections" and "By topic" (Brief §7, Plan §9). No simulation markers. */

export function UnderpricedCard({ domain, sections }: { domain: string; sections: ReportSection[] }) {
  return (
    <Card className="col-span-12 self-start lg:col-span-4">
      <CardHeader>
        <CardTitle>Most underpriced sections</CardTitle>
      </CardHeader>
      <ul className="mt-3 flex flex-col gap-3">
        {sections.map((s) => (
          <li key={s.section} className="rounded-md border border-border p-3">
            <div className="flex items-center gap-2">
              <TriangleAlert aria-hidden="true" className="size-4 shrink-0 text-warning" />
              <span className="sr-only">Underpriced:</span>
              <span className="min-w-0 flex-1 truncate font-mono text-mono text-primary">{s.section}</span>
              <span className="shrink-0 text-body-sm font-semibold text-primary tabular-nums">{gbp(s.gap)} gap</span>
            </div>
            {s.action && <p className="mt-1.5 text-body-sm text-secondary">{s.action}</p>}
            <Link
              href={`/insights?site=${encodeURIComponent(domain)}&section=${encodeURIComponent(s.section)}`}
              className="relative mt-2 inline-flex items-center gap-0.5 rounded-sm after:absolute after:inset-x-0 after:-inset-y-2 after:content-[''] text-body-sm font-medium text-action-hover hover:underline"
            >
              View pages
              <ChevronRight aria-hidden="true" className="size-3.5" />
              <span className="sr-only"> in {s.section}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-caption text-muted">Gap: identified RPM minus contextual ID-less RPM, per 1,000 pageviews.</p>
    </Card>
  )
}

export function TopicTable({ topics }: { topics: ReportTopic[] }) {
  return (
    <Card className="col-span-12 overflow-hidden p-0">
      <CardHeader className="px-4 pt-4 pb-3">
        <CardTitle>By topic</CardTitle>
      </CardHeader>
      <table className="w-full border-collapse text-body-sm">
        <thead className="bg-sunken text-caption text-secondary">
          <tr className="border-y border-border">
            <th scope="col" className="h-9 px-4 text-left font-medium">Topic</th>
            <th scope="col" className="h-9 px-3 text-right font-medium">Pageviews</th>
            <th scope="col" className="h-9 px-3 text-right font-medium">ID-less RPM</th>
            <th scope="col" className="h-9 px-3 text-right font-medium">Identified RPM</th>
            <th scope="col" className="h-9 px-4 text-right font-medium">Contextual uplift</th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {topics.map((t) => (
            <tr key={t.topic} className="h-11 border-b border-border last:border-b-0">
              <th scope="row" className="px-4 text-left font-normal text-primary">{t.topic}</th>
              <td className="px-3 text-right text-primary">{count(t.pageviews)}</td>
              <td className="px-3 text-right text-primary">{gbp(t.idlessRpm)}</td>
              <td className="px-3 text-right text-primary">{gbp(t.identifiedRpm)}</td>
              <td className="px-4 text-right text-success">{signedPct(t.upliftPct)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  )
}
