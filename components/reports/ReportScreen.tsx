"use client"

import * as React from "react"
import { use } from "react"
import { browser } from "react-dom"
import Link from "next/link"
import { ChartColumn } from "lucide-react"
import { useQuery } from "@tanstack/react-query"
import { TopBar } from "@/components/shell/TopBar"
import { PageContent, CardGrid } from "@/components/shell/PageContent"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { KpiTile } from "@/components/common/KpiTile"
import { NoticeBanner } from "@/components/common/NoticeBanner"
import { RpmChart } from "@/components/reports/RpmChart"
import { TopicTable, UnderpricedCard } from "@/components/reports/ReportCards"
import { getReport } from "@/lib/api"
import { gbp, pct, signedPct } from "@/lib/format"
import { useStore } from "@/lib/store"

/*
 * Screen 4: Content value (Brief §7, PRD F5) for the current site. Presented as real
 * reporting: no simulation chips or notes on this screen (PRD F5, Plan §9).
 */
const caption = <span className="text-body-sm text-muted">Last 30 days</span>

export function ReportScreen() {
  use(browser("The analysed site is kept in this browser's localStorage."))
  const domain = useStore((s) => (s.currentSite && s.sites[s.currentSite] ? s.currentSite : null))
  const report = useQuery({
    queryKey: ["report", domain],
    queryFn: () => getReport(domain as string),
    enabled: domain !== null,
  })

  if (!domain) return <EmptyReport />

  const r = report.data
  // P7 builds reports for real sites; until then only the examples have one.
  if (report.isSuccess && r === null) return <NotYetReport domain={domain} />
  return (
    <>
      <TopBar title="Content value" aside={caption} domain={domain} />
      <PageContent>
        <CardGrid>
          {report.isError && (
            <NoticeBanner variant="error" className="col-span-12">
              The report couldn&apos;t be built. Reload the page to try again.
            </NoticeBanner>
          )}
          <div className="col-span-12 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <KpiTile
              label="ID-less RPM"
              loading={!r}
              value={r && gbp(r.kpis.idlessRpm)}
              positive
              sub={r && `${gbp(r.kpis.idlessRpmChange)} versus control`}
            />
            <KpiTile
              label="Uplift versus control"
              loading={!r}
              value={r && signedPct(r.kpis.upliftPct)}
              sub="readers without an ID"
            />
            <KpiTile
              label="Readers without an ID"
              loading={!r}
              value={r && pct(r.kpis.idlessSharePct, 0)}
              sub="of pageviews"
            />
            <KpiTile
              label="Underpriced sections"
              loading={!r}
              value={r?.kpis.underpricedCount}
              sub="with a suggested action"
            />
          </div>
          {r ? (
            <>
              <RpmChart sections={r.sections} />
              <UnderpricedCard domain={domain} sections={r.underpriced} />
              <TopicTable topics={r.topics} />
            </>
          ) : (
            !report.isError && (
              <div aria-hidden="true" className="col-span-12 h-96 animate-pulse rounded-md border border-border bg-surface" />
            )
          )}
        </CardGrid>
      </PageContent>
    </>
  )
}

function NotYetReport({ domain }: { domain: string }) {
  return (
    <>
      <TopBar title="Content value" aside={caption} domain={domain} />
      <PageContent>
        <Card className="flex flex-col items-center px-6 py-12 text-center">
          <h2 className="text-title-section text-primary">The content value report for your own site is coming</h2>
          <p className="mt-1 max-w-md text-body text-secondary">
            This build reports on the example sites only. Your labelled pages are on the Overview tab.
          </p>
          <Button asChild className="mt-6">
            <Link href={`/insights?site=${encodeURIComponent(domain)}`}>Back to the overview</Link>
          </Button>
        </Card>
      </PageContent>
    </>
  )
}

function EmptyReport() {
  return (
    <>
      <TopBar title="Content value" />
      <PageContent>
        <Card className="flex flex-col items-center px-6 py-12 text-center">
          <span aria-hidden="true" className="flex size-10 items-center justify-center rounded-full bg-sunken text-secondary">
            <ChartColumn className="size-5" />
          </span>
          <h2 className="mt-4 text-title-section text-primary">Analyse a site to see its content value</h2>
          <p className="mt-1 max-w-md text-body text-secondary">
            Once your pages are labelled, this report shows where readers without an ID are underpriced.
          </p>
          <Button asChild className="mt-6">
            <Link href="/insights?new=1">Add your site</Link>
          </Button>
        </Card>
      </PageContent>
    </>
  )
}
