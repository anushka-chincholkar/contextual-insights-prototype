import type { Metadata } from "next"
import { Suspense } from "react"
import { LiveScreen } from "@/components/live/LiveScreen"
import { ScreenFallback } from "@/components/shell/ScreenFallback"

export const metadata: Metadata = { title: "Live requests" }

/* Screen 3 (PRD F6). The screen renders only in the browser. */
export default function LivePage() {
  return (
    <Suspense fallback={<ScreenFallback title="Live requests" />}>
      <LiveScreen />
    </Suspense>
  )
}
