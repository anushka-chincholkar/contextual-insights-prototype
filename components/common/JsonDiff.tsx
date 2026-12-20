"use client"

import * as React from "react"
import { Copy } from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { jsonLines, addedSummary } from "@/lib/json-lines"
import type { BidRequest } from "@/lib/types"

/*
 * Brief §6, JSON diff viewer: bg-sunken, mono, max 360px with internal scroll. Tabs "Before" and
 * "After"; in "After", added lines get a 3px success bar, success-tint background and a "+".
 * The copy button copies the tab being shown.
 */
type Props = { before: BidRequest; after: BidRequest; addedPaths: string[] }

export function JsonDiff({ before, after, addedPaths }: Props) {
  const [tab, setTab] = React.useState<"before" | "after">("after")
  const id = React.useId()
  const value = tab === "before" ? before : after
  const lines = jsonLines(value, tab === "after" ? addedPaths : [])

  async function copy() {
    try {
      await navigator.clipboard.writeText(JSON.stringify(value, null, 2))
      toast("Copied to clipboard")
    } catch {
      toast("Couldn't copy: your browser blocked clipboard access")
    }
  }

  const tabs = [
    { key: "before" as const, label: "Before" },
    { key: "after" as const, label: "After" },
  ]

  return (
    <div className="overflow-hidden rounded-md border border-border bg-sunken">
      <div className="flex items-center justify-between border-b border-border px-2 py-1.5">
        <div role="tablist" aria-label="Bid request" className="flex gap-1">
          {tabs.map((t) => (
            <button
              key={t.key}
              role="tab"
              id={`${id}-${t.key}`}
              aria-selected={tab === t.key}
              aria-controls={`${id}-panel`}
              onClick={() => setTab(t.key)}
              onKeyDown={(e) => {
                if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                  const next = tab === "before" ? "after" : "before"
                  setTab(next)
                  document.getElementById(`${id}-${next}`)?.focus()
                }
              }}
              tabIndex={tab === t.key ? 0 : -1}
              className={cn(
                "h-7 rounded-md px-2.5 text-body-sm font-medium transition-colors",
                tab === t.key ? "bg-nav-active text-primary" : "text-secondary hover:bg-nav-active/60"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <button
          onClick={copy}
          className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-body-sm text-secondary hover:bg-nav-active/60 hover:text-primary"
        >
          <Copy aria-hidden="true" className="size-3.5" />
          Copy
        </button>
      </div>
      <pre
        id={`${id}-panel`}
        role="tabpanel"
        aria-labelledby={`${id}-${tab}`}
        tabIndex={0}
        className="max-h-[360px] overflow-auto py-2 font-mono text-mono text-primary"
      >
        {lines.map((line, i) => (
          <div
            key={i}
            className={cn(
              "flex border-l-[3px] pr-3 whitespace-pre",
              line.added ? "border-success bg-success-tint" : "border-transparent"
            )}
          >
            <span aria-hidden="true" className="w-6 shrink-0 text-center text-success select-none">
              {line.added ? "+" : ""}
            </span>
            {line.added && <span className="sr-only">Added: </span>}
            {line.text}
          </div>
        ))}
      </pre>
    </div>
  )
}

/** The short "Added to the bid request" block: only the added lines. */
export function AddedFields({ after, addedPaths }: { after: BidRequest; addedPaths: string[] }) {
  const lines = addedSummary(after as Record<string, unknown>, addedPaths)
  return (
    <div className="overflow-hidden rounded-md border border-border bg-sunken py-2 font-mono text-mono text-primary">
      {lines.map((line) => (
        <div key={line} className="flex border-l-[3px] border-success bg-success-tint pr-3 whitespace-pre">
          <span aria-hidden="true" className="w-6 shrink-0 text-center text-success select-none">
            +
          </span>
          <span className="truncate">{line}</span>
        </div>
      ))}
    </div>
  )
}
