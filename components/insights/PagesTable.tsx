"use client"

import * as React from "react"
import Link from "next/link"
import { ChevronRight } from "lucide-react"
import { Card, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ConfidenceMeter, IntentChip, LabelBadge } from "@/components/chips/chips"
import { Crossfade } from "@/components/common/Crossfade"
import { cn } from "@/lib/utils"
import type { PageRecord } from "@/lib/types"

/*
 * Screen 2, pages table (Brief §6 data table, §7 screen 2): sorted by confidence, highest first.
 * Each row is opened by a button that covers the whole row, so it works by keyboard too.
 */
type Row = PageRecord & { label: NonNullable<PageRecord["label"]> }

type Props = {
  pages: Row[]
  selectedUrl: string | null
  section: string | null
  clearSectionHref: string
  onSelect: (url: string) => void
  rowRefs: React.RefObject<Map<string, HTMLButtonElement>>
}

export function PagesTable({ pages, selectedUrl, section, clearSectionHref, onSelect, rowRefs }: Props) {
  const rows = pages
    .filter((p) => !section || p.section === section)
    .sort((a, b) => b.label.confidence - a.label.confidence)

  return (
    <Card className="col-span-12 overflow-hidden p-0">
      <CardHeader className="px-4 pt-4 pb-3">
        <CardTitle>Pages</CardTitle>
        <span className="text-caption text-muted">Select a page to see how buyers see it</span>
      </CardHeader>
      {section && (
        <div className="flex items-center gap-3 border-t border-border bg-action-tint px-4 py-2 text-body-sm text-secondary">
          <span>
            Showing <span className="font-mono text-mono text-primary">{section}</span>
          </span>
          <Button asChild variant="link" className="text-body-sm text-action-hover">
            <Link href={clearSectionHref}>Clear filter</Link>
          </Button>
        </div>
      )}
      <table className="w-full table-fixed border-collapse text-body-sm">
        <colgroup>
          <col />
          <col className="w-[132px]" />
          <col className="w-[116px]" />
          <col className="w-[116px]" />
          <col className="w-10" />
        </colgroup>
        <thead className="bg-sunken text-left text-caption text-secondary">
          <tr className="border-y border-border">
            <th scope="col" className="h-9 px-4 font-medium">Page</th>
            <th scope="col" className="h-9 px-3 font-medium">Intent stage</th>
            <th scope="col" className="h-9 px-3 font-medium">Label</th>
            <th scope="col" className="h-9 px-3 font-medium">Confidence</th>
            <th scope="col" className="w-10"><span className="sr-only">Open</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => {
            const selected = p.url === selectedUrl
            return (
              <tr
                key={p.url}
                className={cn(
                  "relative h-11 border-b border-border last:border-b-0 transition-colors",
                  selected ? "bg-action-tint" : "hover:bg-sunken"
                )}
              >
                <td className="px-4">
                  <button
                    ref={(el) => {
                      if (el) rowRefs.current.set(p.url, el)
                      else rowRefs.current.delete(p.url)
                    }}
                    onClick={() => onSelect(p.url)}
                    aria-current={selected ? "true" : undefined}
                    className="block w-full truncate text-left font-mono text-mono text-primary after:absolute after:inset-0 after:content-['']"
                  >
                    {p.path}
                  </button>
                </td>
                <td className="px-3 whitespace-nowrap">
                  <Crossfade swapKey={p.label.label_type}>
                    <IntentChip intent={p.label.intent_stage} />
                  </Crossfade>
                </td>
                <td className="px-3 whitespace-nowrap">
                  <Crossfade swapKey={p.label.label_type}>
                    <LabelBadge type={p.label.label_type} />
                  </Crossfade>
                </td>
                <td className="px-3 whitespace-nowrap">
                  <Crossfade swapKey={p.label.label_type}>
                    <ConfidenceMeter value={p.label.confidence} />
                  </Crossfade>
                </td>
                <td className="pr-3 text-muted">
                  <ChevronRight aria-hidden="true" className="size-4" />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {rows.length === 0 && <p className="px-4 py-6 text-body-sm text-secondary">No labelled pages in this section yet.</p>}
    </Card>
  )
}
