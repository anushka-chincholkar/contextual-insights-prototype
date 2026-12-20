"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useQuery } from "@tanstack/react-query"
import { TopBar } from "@/components/shell/TopBar"
import { PageContent, CardGrid } from "@/components/shell/PageContent"
import { NoticeBanner } from "@/components/common/NoticeBanner"
import { UrlHeroInput } from "@/components/insights/UrlHeroInput"
import { LabellingCard } from "@/components/insights/LabellingCard"
import { WhatsHappeningCard } from "@/components/insights/WhatsHappeningCard"
import { exampleFor } from "@/data/examples"
import { getBudget } from "@/lib/api"
import { startExampleCrawl } from "@/lib/runners"
import { useStore } from "@/lib/store"
import { domainOf, isWebAddress, INVALID_URL_MESSAGE } from "@/lib/url"

/*
 * Screen 1: Add and label your site (Brief §7, PRD F3 and F4). Labelling progress appears below
 * the input on the same screen; when it finishes, the site overview opens in its place.
 */
export function AddScreen() {
  const router = useRouter()
  const crawl = useStore((s) => s.crawl)
  const clearCrawl = useStore((s) => s.clearCrawl)
  const budget = useQuery({ queryKey: ["budget"], queryFn: getBudget })

  const [value, setValue] = React.useState(() => crawl?.startUrl ?? "")
  const [error, setError] = React.useState<string | null>(null)
  const [notice, setNotice] = React.useState<string | null>(null)

  const active = crawl !== null && crawl.phase !== "done"

  // Handover: when labelling finishes, the site overview opens in this screen's place.
  React.useEffect(() => {
    if (crawl?.phase !== "done") return
    const domain = crawl.domain
    clearCrawl()
    router.replace(`/insights?site=${encodeURIComponent(domain)}`)
  }, [crawl?.phase, crawl?.domain, clearCrawl, router])

  function submit(input: string) {
    setNotice(null)
    if (!isWebAddress(input)) {
      setError(INVALID_URL_MESSAGE)
      return
    }
    setError(null)
    const example = exampleFor(domainOf(input))
    if (example) {
      startExampleCrawl(example)
      return
    }
    // P1 runs on the example sites only; P2 to P4 add real fetching and labelling.
    setNotice("Analysing your own site isn't switched on in this build yet. Try one of the examples.")
  }

  return (
    <>
      <TopBar title="Contextual Insights" domain={active ? crawl.domain : undefined} />
      <PageContent>
        <CardGrid>
          {notice && (
            <NoticeBanner variant="info" className="col-span-12">
              {notice}
            </NoticeBanner>
          )}
          <UrlHeroInput
            value={value}
            onChange={(v) => {
              setValue(v)
              if (error) setError(null)
            }}
            onSubmit={submit}
            error={error}
            busy={active}
            sitesRemaining={budget.data?.sitesRemaining}
          />
          {active && (
            <>
              <LabellingCard crawl={crawl} />
              <WhatsHappeningCard crawl={crawl} />
            </>
          )}
        </CardGrid>
      </PageContent>
    </>
  )
}
