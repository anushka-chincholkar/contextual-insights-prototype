import { redirect } from "next/navigation"

// PRD §8: the root redirects to Contextual Insights. next.config.ts also redirects before render.
export default function Home() {
  redirect("/insights")
}
