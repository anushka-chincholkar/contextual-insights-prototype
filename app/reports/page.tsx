import type { Metadata } from "next"
import { Suspense } from "react"
import { ReportScreen } from "@/components/reports/ReportScreen"
import { ScreenFallback } from "@/components/shell/ScreenFallback"

export const metadata: Metadata = { title: "Content value" }

/* Screen 4 (PRD F5): the report for the current site, or an empty state. Browser-only. */
export default function ReportsPage() {
  return (
    <Suspense fallback={<ScreenFallback title="Content value" />}>
      <ReportScreen />
    </Suspense>
  )
}
