import { Card, CardHeader, CardTitle } from "@/components/ui/card"
import { StatusIcon, type Status } from "@/components/common/StatusIcon"
import type { Crawl } from "@/lib/store"

/* Screen 1, "What's happening" (Brief §7): three live steps and the handover note. */
export function WhatsHappeningCard({ crawl }: { crawl: Crawl }) {
  const chosen = crawl.chosen
  const finding = crawl.phase === "finding"
  // A chosen page is settled once it has any result: full, quick, unreadable or failed.
  const settled = (state?: string) => state !== undefined && state !== "queued" && state !== "analysing"
  const chosenDone = chosen.every((url) => settled(crawl.pages.find((p) => p.url === url)?.state))
  const others = crawl.pages.filter((p) => !chosen.includes(p.url))
  const quickDone = others.every((p) => settled(p.state))

  const steps: { name: string; detail?: string; status: Status }[] = [
    {
      name: "Finding your pages",
      detail: crawl.found !== null ? `${crawl.found} found` : undefined,
      status: finding ? "running" : "done",
    },
    {
      name: chosen.length === 1 ? "Reading and labelling your page" : `Reading and labelling up to ${chosen.length || 5} pages`,
      status: finding ? "pending" : chosenDone ? "done" : "running",
    },
  ]
  // Single-page analysis (P2) has no other pages to quick-label.
  if (finding || others.length > 0)
    steps.push({ name: "Quick labels for the rest", status: finding ? "pending" : quickDone ? "done" : "running" })

  return (
    <Card className="col-span-12 self-start lg:col-span-4">
      <CardHeader>
        <CardTitle>What&apos;s happening</CardTitle>
      </CardHeader>
      <ol className="mt-3 flex flex-col gap-3">
        {steps.map((step) => (
          <li key={step.name} className="flex items-center gap-2.5 text-body text-primary">
            <StatusIcon status={step.status} />
            <span>
              {step.name}
              {step.detail && <span className="ml-1.5 text-body-sm text-muted">· {step.detail}</span>}
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-4 border-t border-border pt-3 text-body-sm text-secondary">
        When labelling finishes, or after 45 seconds, your site overview opens here.
      </p>
    </Card>
  )
}
