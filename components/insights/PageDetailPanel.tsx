"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowUpRight, ChevronRight, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { AddedFields, JsonDiff } from "@/components/common/JsonDiff"
import { Crossfade } from "@/components/common/Crossfade"
import { LabelThisPage, WhatChanged } from "@/components/insights/LabelThisPage"
import {
  ConfidenceMeter,
  DealPill,
  IntentChip,
  KeywordChip,
  LabelBadge,
  SuitabilityChip,
  TopicChip,
} from "@/components/chips/chips"
import { buildAfter, buildBefore } from "@/lib/bid-request"
import { matchDeal } from "@/lib/deals"
import type { PageRecord, SiteRecord } from "@/lib/types"

/*
 * Screen 2 side panel, "How buyers see this page" (Brief §6 side panel). Non-modal (Plan D21):
 * the table stays usable, focus moves into the panel when it opens, Escape closes it and the
 * caller returns focus to the selected row. Selecting another row swaps the content in place
 * (the caller keys it by page URL).
 */
type Props = {
  site: SiteRecord
  page: PageRecord & { label: NonNullable<PageRecord["label"]> }
  onClose: () => void
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[116px_1fr] items-start gap-3 py-2">
      <dt className="pt-1 text-body-sm text-secondary">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  )
}

export function PageDetailPanel({ site, page, onClose }: Props) {
  const headingRef = React.useRef<HTMLHeadingElement>(null)
  const [showFull, setShowFull] = React.useState(false)
  const { label } = page

  const deal = matchDeal(label)
  const before = buildBefore(page.url, site.domain)
  const { after, addedPaths } = buildAfter(before, label, deal)
  const quick = label.label_type === "quick"
  const restricted = label.suitability === "restricted"

  // Move focus into the panel when it opens. The caller keys the panel by page, so a new
  // page remounts it: focus moves again and "Show full bid request" starts closed.
  React.useEffect(() => {
    headingRef.current?.focus({ preventScroll: true })
  }, [])

  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose()
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [onClose])

  const liveHref = `/insights/live?site=${encodeURIComponent(site.domain)}&url=${encodeURIComponent(page.url)}`

  return (
    <aside
      aria-labelledby="page-panel-title"
      className="z-20 w-full shrink-0 overflow-y-auto border-l border-border bg-surface shadow-pop max-xl:fixed max-xl:top-14 max-xl:right-0 max-xl:bottom-0 max-xl:max-w-[500px] xl:sticky xl:top-14 xl:h-[calc(100vh-3.5rem)] xl:w-[500px]"
    >
      <div className="p-5">
        <div className="flex items-center justify-between">
          <p className="text-caption text-secondary">How buyers see this page</p>
          <button
            onClick={onClose}
            aria-label="Close page detail"
            className="inline-flex size-8 items-center justify-center rounded-md text-secondary hover:bg-sunken hover:text-primary"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>

        <h2 id="page-panel-title" ref={headingRef} tabIndex={-1} className="mt-1 text-title-section text-primary outline-none">
          {label.title}
        </h2>
        <p className="mt-0.5 truncate font-mono text-mono text-secondary">{page.path}</p>

        <Crossfade swapKey={label.label_type}>
          <div className="mt-3 flex items-center gap-3">
            <LabelBadge type={label.label_type} />
            <ConfidenceMeter value={label.confidence} />
            {!site.isExample && (
              <Button asChild variant="link" className="ml-auto text-body-sm">
                <a href={page.url} target="_blank" rel="noreferrer">
                  Open page <ArrowUpRight aria-hidden="true" className="size-3.5" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              </Button>
            )}
          </div>
          {quick &&
            (site.isExample ? (
              <p className="mt-2 text-body-sm text-secondary">Quick label: full analysis pending</p>
            ) : (
              <LabelThisPage domain={site.domain} url={page.url} />
            ))}
          <WhatChanged url={page.url} />
          {page.state === "unreadable" && (
            <p className="mt-2 text-body-sm text-secondary">
              We couldn’t read this page, so it has a quick label from its address. In practice, sites allow our crawler.
            </p>
          )}
          {/* The deal row already says so when "English only" is the reason that applies. */}
          {label.language !== "en" && !deal.reason.includes("English") && (
            <p className="mt-2 text-body-sm text-secondary">
              This page isn’t in English. The pilot covers English pages only, so it can’t join a deal.
            </p>
          )}

          <dl className="mt-3">
            <Row label="Topic">
              <TopicChip topic={label.primary_topic} />
            </Row>
            <Row label="Keywords">
              <div className="flex flex-wrap gap-1.5">
                {label.keywords.map((k) => (
                  <KeywordChip key={k}>{k}</KeywordChip>
                ))}
              </div>
            </Row>
            <Row label="Intent stage">
              <IntentChip intent={label.intent_stage} />
            </Row>
            <Row label="Suitability">
              <SuitabilityChip suitability={label.suitability} />
            </Row>
            <Row label="Curated deal">
              {deal.matched ? (
                <div className="flex flex-col items-start gap-1.5">
                  <DealPill name={deal.deal.name} />
                  <p className="text-body-sm text-secondary">{deal.reason}</p>
                </div>
              ) : (
                <p className="pt-1 text-body-sm text-secondary">{deal.reason}</p>
              )}
            </Row>
          </dl>
        </Crossfade>

        {!restricted && (
          <div className="mt-3 border-t border-border pt-4">
            <h3 className="text-title-card text-primary">Added to the bid request</h3>
            <div className="mt-2">
              {showFull ? <JsonDiff before={before} after={after} addedPaths={addedPaths} /> : <AddedFields after={after} addedPaths={addedPaths} />}
            </div>
            <Button variant="link" className="mt-2 text-body-sm" aria-expanded={showFull} onClick={() => setShowFull((v) => !v)}>
              {showFull ? "Hide full bid request" : "Show full bid request"}
              <ChevronRight aria-hidden="true" className={showFull ? "size-3.5 -rotate-90" : "size-3.5"} />
            </Button>
          </div>
        )}

        <div className="mt-5 flex justify-end">
          {restricted ? (
            <p className="text-body-sm text-secondary">No ads are shown on restricted pages, so buyers never see this page.</p>
          ) : (
            <Button asChild>
              <Link href={liveHref}>Send a live request for this page</Link>
            </Button>
          )}
        </div>
      </div>
    </aside>
  )
}
