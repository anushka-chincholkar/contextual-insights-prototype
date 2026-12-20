import { Card, CardHeader, CardTitle } from "@/components/ui/card"
import { DealPill } from "@/components/chips/chips"
import type { Deal } from "@/lib/types"
import { cn } from "@/lib/utils"

/* Screen 2, deal categories (Brief §7): each eligible deal with a page count, and the eligibility rule. */
export function DealsCard({ deals, className }: { deals: { deal: Deal; pages: number }[]; className?: string }) {
  return (
    <Card className={cn("col-span-12 lg:col-span-4", className)}>
      <CardHeader>
        <CardTitle>Deal categories</CardTitle>
      </CardHeader>
      {deals.length === 0 ? (
        <p className="mt-3 text-body-sm text-secondary">No pages qualify for a curated deal yet.</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-2.5">
          {deals.map(({ deal, pages }) => (
            <li key={deal.id} className="flex items-center justify-between gap-3">
              <DealPill name={deal.name} />
              <span className="text-body-sm text-secondary tabular-nums">
                {pages} {pages === 1 ? "page" : "pages"}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 border-t border-border pt-3 text-caption text-muted">
        Only fully labelled, safe pages with confidence 0.7 or more join deals.
      </p>
    </Card>
  )
}
