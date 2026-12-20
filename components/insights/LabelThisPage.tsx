"use client"

import { useQuery } from "@tanstack/react-query"
import { LoaderCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { NoticeBanner } from "@/components/common/NoticeBanner"
import { getBudget } from "@/lib/api"
import { labelThisPage, SITE_ALLOWANCE_USED, useLabelRequests, type Change } from "@/lib/label-page"

/*
 * Side panel, quick-labelled page (Plan D12, Brief §8 copy). Offers a full analysis on request;
 * hidden with a note once the site's allowance for today is used up (D13).
 */
export function LabelThisPage({ domain, url }: { domain: string; url: string }) {
  const request = useLabelRequests((s) => s.requests[url])
  const budget = useQuery({ queryKey: ["budget", domain], queryFn: () => getBudget(domain) })
  const used = budget.data !== undefined && (budget.data.upgradesRemaining === 0 || budget.data.llmRemaining === 0)
  const busy = request?.status === "waiting" || request?.status === "analysing"

  if (request?.status === "budget" || (used && !busy)) {
    return (
      <NoticeBanner variant="info" className="mt-2">
        {request?.status === "budget" ? request.message : SITE_ALLOWANCE_USED}
      </NoticeBanner>
    )
  }
  if (request?.status === "unreadable") {
    return (
      <NoticeBanner variant="warning" className="mt-2">
        {request.message}
      </NoticeBanner>
    )
  }

  return (
    <div className="mt-2 flex flex-wrap items-center gap-3">
      <p className="text-body-sm text-secondary">Quick label: full analysis pending</p>
      <Button
        variant="secondary"
        className="ml-auto"
        disabled={busy}
        onClick={() => {
          void labelThisPage(domain, url).then(() => budget.refetch())
        }}
      >
        {busy && <LoaderCircle aria-hidden="true" className="size-4 animate-spin text-action" />}
        {request?.status === "waiting" ? "Waiting for a slot…" : request?.status === "analysing" ? "Labelling…" : "Label this page"}
      </Button>
      {request?.status === "failed" && <p className="w-full text-body-sm text-danger">{request.message} Try again.</p>}
    </div>
  )
}

/** After an upgrade: what the full label changed, shown once in the panel. */
export function WhatChanged({ url }: { url: string }) {
  const request = useLabelRequests((s) => s.requests[url])
  if (request?.status !== "done") return null
  return (
    <div className="mt-3 rounded-md bg-success-tint p-3" role="status">
      <p className="text-body-sm font-medium text-primary">Full label ready. What changed:</p>
      <ul className="mt-1.5 flex flex-col gap-1">
        {request.changes.map((c: Change) => (
          <li key={c.field} className="grid grid-cols-[96px_1fr] text-body-sm text-secondary">
            <span>{c.field}</span>
            <span>
              <span className="line-through decoration-muted">{c.from}</span> → <span className="text-primary">{c.to}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
