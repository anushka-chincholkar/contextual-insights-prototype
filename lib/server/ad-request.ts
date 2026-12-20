import { getLabel, memoryLabels } from "@/lib/server/cache"
import { quickLabel } from "@/lib/quick-label"
import { runTrace, type Lookup } from "@/lib/trace"
import type { Label, TraceResult } from "@/lib/types"

/*
 * POST /api/ad-request, the work (PRD F6, Plan §3.1, D7). The context lookup is the real one:
 * this instance's memory map of full labels (the context-store stand-in), then Blobs, timed as it
 * happens. Only a full label is a hit; a page with none, or only a quick label, gets a quick
 * label from its address and title with no fetch, and the browser queues the full analysis.
 */
type Deps = { read?: (url: string) => Promise<Label | null>; memory?: Map<string, Label> }

export async function contextLookup(url: string, title: string | undefined, deps: Deps = {}): Promise<Lookup> {
  const warm = (deps.memory ?? memoryLabels).has(url)
  const label = await (deps.read ?? getLabel)(url)
  if (label?.label_type === "full") return { found: true, label, source: warm ? "memory" : "store" }
  return { found: false, quick: quickLabel(url, title) }
}

export function adRequest(url: string, domain: string, title?: string, deps: Deps = {}): Promise<TraceResult> {
  return runTrace(url, domain, { lookup: (clean) => contextLookup(clean, title, deps) })
}
