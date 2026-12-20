import { z } from "zod"
import { simulateReport } from "@/lib/simulate"
import type { ApiError, Label } from "@/lib/types"

/*
 * POST /api/report { domain, labels } (PRD F5, Plan §7). The browser sends the labels its
 * overview shows, so the report always matches the overview (example sites included, and
 * after the dev server restarts); the simulation itself is pure (lib/simulate.ts).
 */
const LabelShape = z
  .object({
    url: z.string().max(2048),
    section: z.string().max(300),
    label_type: z.enum(["full", "quick"]),
    primary_topic: z.string().max(120),
    intent_stage: z.enum(["researching", "comparing", "ready_to_buy", "unknown"]),
    suitability: z.enum(["safe", "sensitive", "restricted"]),
    confidence: z.number().min(0).max(1),
  })
  .passthrough()
const Body = z.object({ domain: z.string().max(253), labels: z.array(LabelShape).max(200) })

export async function POST(request: Request) {
  let body: z.infer<typeof Body>
  try {
    body = Body.parse(await request.json())
  } catch {
    return Response.json({ error: { code: "bad_request", message: "Something went wrong with that request. Try again." } } satisfies ApiError, { status: 400 })
  }
  const report = simulateReport(body.domain.toLowerCase(), body.labels as unknown as Label[])
  if (!report)
    return Response.json({ error: { code: "no_site", message: "Analyse a site to see its content value." } } satisfies ApiError, { status: 404 })
  return Response.json(report)
}
