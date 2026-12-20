import type { Metadata } from "next"
import { Suspense } from "react"
import { InsightsScreen } from "@/components/insights/InsightsScreen"
import { ScreenFallback } from "@/components/shell/ScreenFallback"

export const metadata: Metadata = { title: "Contextual Insights" }

/* Screens 1 and 2 (PRD §8 repository layout). The screen renders only in the browser. */
export default function InsightsPage() {
  return (
    <Suspense fallback={<ScreenFallback title="Contextual Insights" />}>
      <InsightsScreen />
    </Suspense>
  )
}
