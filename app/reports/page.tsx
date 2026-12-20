import type { Metadata } from "next"
import Link from "next/link"
import { ChartColumn } from "lucide-react"
import { TopBar } from "@/components/shell/TopBar"
import { PageContent } from "@/components/shell/PageContent"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"

export const metadata: Metadata = { title: "Content value" }

/*
 * Screen 4 with no site analysed yet (Brief §7): an empty state linking to screen 1.
 * P7 adds the report itself once a site exists.
 */
export default function ReportsPage() {
  return (
    <>
      <TopBar title="Content value" />
      <PageContent>
        <Card className="flex flex-col items-center px-6 py-12 text-center">
          <span
            aria-hidden="true"
            className="flex size-10 items-center justify-center rounded-full bg-sunken text-secondary"
          >
            <ChartColumn className="size-5" />
          </span>
          <h2 className="mt-4 text-title-section text-primary">Analyse a site to see its content value</h2>
          <p className="mt-1 max-w-md text-body text-secondary">
            Once your pages are labelled, this report shows where readers without an ID are underpriced.
          </p>
          <Button asChild className="mt-6">
            <Link href="/insights">Add your site</Link>
          </Button>
        </Card>
      </PageContent>
    </>
  )
}
