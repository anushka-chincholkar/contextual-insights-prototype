"use client"

import * as React from "react"
import { use } from "react"
import { browser } from "react-dom"
import { useRouter, useSearchParams } from "next/navigation"
import { useReducedMotion } from "motion/react"
import { toast } from "sonner"
import { TopBar } from "@/components/shell/TopBar"
import { SubTabs } from "@/components/shell/SubTabs"
import { PageContent, CardGrid } from "@/components/shell/PageContent"
import { Card, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { UrlField } from "@/components/common/UrlField"
import { ChipButton } from "@/components/common/ChipButton"
import { JsonDiff } from "@/components/common/JsonDiff"
import { StaticBadge } from "@/components/chips/chips"
import { Timeline, type StepView } from "@/components/live/Timeline"
import { BudgetCard, LabelUpgradeCard, PriceCard, RecentRequestsCard } from "@/components/live/SideCards"
import { announce } from "@/lib/announce"
import { sendAdRequest } from "@/lib/api"
import { duration } from "@/lib/format"
import { queueExampleUpgrade, queueLiveUpgrade } from "@/lib/runners"
import { useSite, useStore } from "@/lib/store"
import { cn } from "@/lib/utils"
import type { Label, SiteRecord, TraceResult } from "@/lib/types"

/*
 * Screen 3: Live requests (Brief §7, PRD F6). One anonymous ad request is traced step by step:
 * the lookup, labels and deal match run the real code over the site's labels; buyers and the
 * auction are simulated and marked so. A page we haven't seen gets a quick label at once and
 * is queued for full analysis, which lands a few seconds later.
 */
const REVEAL_MS = 250
const EMPTY: TraceResult[] = []

export function LiveScreen() {
  use(browser("The analysed site is kept in this browser's localStorage."))
  const router = useRouter()
  const params = useSearchParams()
  const site = useSite(params.get("site"))

  React.useEffect(() => {
    if (!site) router.replace("/insights?new=1")
  }, [site, router])

  if (!site) return null
  return <LiveRequests key={site.domain} site={site} initialUrl={params.get("url")} />
}

function LiveRequests({ site, initialUrl }: { site: SiteRecord; initialUrl: string | null }) {
  const router = useRouter()
  const reduce = useReducedMotion()
  const recent = useStore((s) => s.recent[site.domain] ?? EMPTY)
  const addRecent = useStore((s) => s.addRecent)
  const upgrades = useStore((s) => s.upgrades)

  const [value, setValue] = React.useState(initialUrl ?? "")
  const [error, setError] = React.useState<string | null>(null)
  const [sending, setSending] = React.useState(false)
  const [result, setResult] = React.useState<TraceResult | null>(null)
  const [revealedCount, setRevealed] = React.useState(0)
  const [showDetail, setShowDetail] = React.useState(false)
  const timelineRef = React.useRef<HTMLHeadingElement>(null)

  const labelled = site.pages.filter((p) => p.label && p.label.suitability !== "restricted")
  const unseen = site.unseenPool

  // Reveal the steps one at a time (Brief §8); all at once with reduced motion.
  const revealed = result && reduce ? result.steps.length : revealedCount
  React.useEffect(() => {
    if (!result || revealed >= result.steps.length) return
    const t = setTimeout(() => setRevealed((n) => n + 1), REVEAL_MS)
    return () => clearTimeout(t)
  }, [result, revealed])

  const send = React.useCallback(
    async (input: string) => {
      setValue(input)
      setSending(true)
      // A known title (from discovery or the page's label) sharpens the quick label on a miss.
      const known = site.pages.find((p) => p.url === input) ?? site.unseenPool.find((p) => p.url === input)
      const outcome = await sendAdRequest(site, input, known?.title)
      setSending(false)
      if (!outcome.ok) {
        setError(outcome.message)
        return
      }
      setError(null)
      setShowDetail(false)
      setResult(outcome.result)
      setRevealed(0)
      addRecent(outcome.result)
      if (outcome.result.cache === "miss") {
        let queued = false
        if (outcome.pool?.full) {
          queued = queueExampleUpgrade(site.domain, outcome.result.url)
        } else if (!site.isExample) {
          queued = queueLiveUpgrade(site.domain, outcome.result.url)
        }
        if (queued) toast("Page queued for full analysis")
      }
      announce(
        `Request finished in ${duration(outcome.result.contextMs)}: ${outcome.result.cache === "hit" ? "cache hit" : "new page, quick label"}`
      )
    },
    [site, addRecent]
  )

  // A link from the overview's side panel (&url=) sends once on arrival, then drops the parameter.
  const autoSent = React.useRef(false)
  React.useEffect(() => {
    if (!initialUrl || autoSent.current) return
    autoSent.current = true
    void send(initialUrl)
    router.replace(`/insights/live?site=${encodeURIComponent(site.domain)}`, { scroll: false })
  }, [initialUrl, send, router, site.domain])

  function randomLabelled() {
    const pick = labelled[Math.floor(Math.random() * labelled.length)]
    if (pick) void send(pick.url)
  }

  function replay(r: TraceResult) {
    setValue(r.url)
    setError(null)
    setShowDetail(false)
    setResult(r)
    setRevealed(r.steps.length)
    timelineRef.current?.focus({ preventScroll: true })
  }

  // Step 8 and the upgrade card follow the queued page's full analysis.
  const upgrade = result?.cache === "miss" ? upgrades[result.url] : undefined
  const blocked = upgrade?.status === "blocked"
  const fullLabel: Label | null =
    upgrade?.status === "done"
      ? (site.pages.find((p) => p.url === result?.url && p.label?.label_type === "full")?.label ?? null)
      : null

  let steps: StepView[] = []
  if (result) {
    steps = result.steps.map((s, i) => ({
      ...s,
      status: i < revealed ? "final" : i === revealed ? "running" : "pending",
    }))
    if (result.cache === "miss" && revealed >= result.steps.length) {
      const seconds = upgrade?.doneAt ? Math.max(1, Math.round((upgrade.doneAt - upgrade.queuedAt) / 1000)) : null
      steps.push({
        id: "queued",
        name: "Page queued for full analysis",
        description: blocked
          ? (upgrade?.message ?? "Queued; full analysis is busy right now")
          : fullLabel && seconds !== null
            ? `Full label ready ${seconds} seconds later; next request gets it from the cache`
            : "Reading and labelling the page in the background",
        elapsedMs: result.steps[result.steps.length - 1].elapsedMs,
        kind: "measured",
        state: blocked ? "fallback" : "done",
        status: fullLabel || blocked ? "final" : "running",
        timeText: seconds !== null && fullLabel ? `+${seconds} s` : undefined,
      })
    }
  }
  const done = result !== null && revealed >= result.steps.length

  return (
    <>
      <TopBar title={site.domain} titleIsSite aside={<SubTabs domain={site.domain} />} />
      <PageContent>
        <CardGrid>
          <Card className="col-span-12">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-title-card text-primary">Send an ad request for any page on your site</h2>
              <div className="flex flex-wrap gap-2" aria-label="Request details">
                <StaticBadge>UK</StaticBadge>
                <StaticBadge>Safari on iPhone</StaticBadge>
                <StaticBadge>No user ID</StaticBadge>
              </div>
            </div>
            <form
              noValidate
              className="mt-3 flex flex-wrap items-start gap-3"
              onSubmit={(e) => {
                e.preventDefault()
                void send(value)
              }}
            >
              <UrlField
                label="Page address"
                placeholder={`https://www.${site.domain}/…`}
                value={value}
                error={error}
                onChange={(e) => {
                  setValue(e.target.value)
                  if (error) setError(null)
                }}
              />
              <Button type="submit" className="h-11" loading={sending}>
                Send request
              </Button>
            </form>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-body-sm text-secondary">Or:</span>
              {labelled.length > 0 && <ChipButton onClick={randomLabelled}>A random labelled page</ChipButton>}
              {unseen.length > 0 && <ChipButton onClick={() => void send(unseen[0].url)}>A page we haven&apos;t seen</ChipButton>}
            </div>
          </Card>

          <Card className="col-span-12 self-start lg:col-span-8">
            <CardHeader>
              <CardTitle>
                <span ref={timelineRef} tabIndex={-1} className="outline-none">
                  Request timeline
                </span>
              </CardTitle>
              {result && (
                <span
                  className={cn(
                    "inline-flex h-6 items-center rounded-full px-2.5 text-caption font-medium",
                    result.cache === "hit" ? "bg-success-tint text-success" : "bg-warning-tint text-warning"
                  )}
                >
                  {result.cache === "hit" ? "Cache hit" : "New page: quick label"}
                </span>
              )}
            </CardHeader>
            {result ? (
              <>
                <p className="mt-1 truncate font-mono text-mono text-secondary">{result.path}</p>
                <Timeline steps={steps} />
                <div className="mt-3 flex flex-wrap gap-2 border-t border-border pt-4">
                  {/* Buttons have no disabled style (Brief §6), so this one appears once the trace finishes. */}
                  {/* A new request for the same page: shows the next request reading the cache. */}
                  {done && (
                    <Button variant="secondary" onClick={() => void send(result.url)} loading={sending}>
                      Fire another
                    </Button>
                  )}
                  <Button variant="secondary" aria-expanded={showDetail} onClick={() => setShowDetail((v) => !v)}>
                    {showDetail ? "Hide technical detail" : "Show technical detail"}
                  </Button>
                </div>
                {showDetail && (
                  <div className="mt-4">
                    <JsonDiff before={result.before} after={result.after} addedPaths={result.addedPaths} />
                  </div>
                )}
              </>
            ) : (
              <p className="mt-3 text-body-sm text-secondary">
                Send a request to watch it pick up your page&apos;s labels and deal, step by step.
              </p>
            )}
          </Card>

          <div className="col-span-12 flex flex-col gap-4 lg:col-span-4">
            <BudgetCard contextMs={done ? result.contextMs : null} />
            {result && done && <PriceCard result={result} fullLabel={fullLabel} />}
            {result && done && result.cache === "miss" && !blocked && <LabelUpgradeCard quick={result.label} full={fullLabel} />}
            <RecentRequestsCard recent={recent} selectedId={result?.id ?? null} onSelect={replay} />
          </div>
        </CardGrid>
      </PageContent>
    </>
  )
}
