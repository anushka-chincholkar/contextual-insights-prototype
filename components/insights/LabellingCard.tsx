"use client"

import * as React from "react"
import { motion, useReducedMotion } from "motion/react"
import { Card, CardHeader, CardTitle } from "@/components/ui/card"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { LabelBadge, TopicChip } from "@/components/chips/chips"
import { StatusIcon, type Status } from "@/components/common/StatusIcon"
import type { Crawl } from "@/lib/store"
import type { PageRecord, PageState } from "@/lib/types"

/*
 * Screen 1, "Labelling your pages" (Brief §6 page progress row and summary bar, §7 screen 1).
 * Shows up to 8 rows, then "+ N more quick-labelled pages".
 */
const VISIBLE_ROWS = 8

const STATE_ICON: Record<PageState, Status> = {
  queued: "pending",
  analysing: "running",
  full: "done",
  quick: "quick",
  unreadable: "warning",
  failed: "failed",
}

function RowResult({ page }: { page: PageRecord }) {
  switch (page.state) {
    case "queued":
      return <span className="text-caption text-muted">Queued</span>
    case "analysing":
      return <span className="text-caption text-secondary">Analysing…</span>
    case "full":
    case "quick":
      return page.label ? (
        <span className="flex min-w-0 items-center gap-2">
          <TopicChip topic={page.label.primary_topic} />
          <LabelBadge type={page.label.label_type} />
        </span>
      ) : null
    case "unreadable":
      return (
        <span className="flex items-center gap-2 text-caption">
          <span className="text-warning">Couldn&apos;t read</span>
          <span className="text-secondary">Quick label used</span>
        </span>
      )
    case "failed":
      return <span className="text-caption text-danger">Couldn&apos;t classify</span>
  }
}

function ProgressRow({ page }: { page: PageRecord }) {
  const reduce = useReducedMotion()
  return (
    <motion.li
      initial={reduce ? false : { opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
      className="flex min-h-11 items-center gap-3 border-b border-border py-2 last:border-b-0"
    >
      <StatusIcon status={STATE_ICON[page.state]} />
      <Tooltip>
        <TooltipTrigger asChild>
          <span tabIndex={0} className="min-w-0 flex-1 truncate rounded-sm font-mono text-mono text-primary">
            {page.path}
          </span>
        </TooltipTrigger>
        <TooltipContent className="max-w-md font-mono text-mono break-all">{page.url}</TooltipContent>
      </Tooltip>
      <RowResult page={page} />
    </motion.li>
  )
}

export function LabellingCard({ crawl }: { crawl: Crawl }) {
  const chosenCount = crawl.chosen.length
  // Only the chosen pages count: another page may already have a full label from an earlier visit.
  const full = crawl.pages.filter((p) => p.state === "full" && crawl.chosen.includes(p.url)).length
  const quick = crawl.pages.filter((p) => p.state === "quick" || p.state === "unreadable").length
  const rows = crawl.pages.slice(0, VISIBLE_ROWS)
  const hidden = crawl.pages.length - rows.length
  const progress = chosenCount === 0 ? 0 : full / chosenCount

  return (
    <Card className="col-span-12 lg:col-span-8">
      <CardHeader>
        <CardTitle>Labelling your pages</CardTitle>
        <span className="text-caption text-muted">
          {crawl.isExample ? "About 15 seconds" : chosenCount <= 1 ? "About 10 seconds" : "About 45 seconds"}
        </span>
      </CardHeader>

      <p className="mt-3 text-body-sm text-secondary">
        {crawl.phase === "finding"
          ? "Finding your pages…"
          : `${full} of ${chosenCount} ${chosenCount === 1 ? "page" : "pages"} fully analysed · ${quick} quick-labelled`}
      </p>
      <div
        role="progressbar"
        aria-label="Pages fully analysed"
        aria-valuemin={0}
        aria-valuemax={chosenCount}
        aria-valuenow={full}
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-nav-active"
      >
        <div
          className="h-full rounded-full bg-action transition-[width] duration-[320ms] ease-standard"
          style={{ width: `${Math.round(progress * 100)}%` }}
        />
      </div>
      <p className="mt-2 text-caption text-muted">
        Your pages are labelled before any ad is served, so even your first readers are valued fully.
      </p>

      {rows.length > 0 && (
        <ul className="mt-2">
          {rows.map((page) => (
            <ProgressRow key={page.url} page={page} />
          ))}
        </ul>
      )}
      {hidden > 0 && (
        <p className="mt-1 border-t border-border pt-3 pl-[30px] text-body-sm text-muted">
          + {hidden} more quick-labelled {hidden === 1 ? "page" : "pages"}
        </p>
      )}
    </Card>
  )
}
