import { connection } from "next/server"
import { env } from "@/lib/server/env"
import { upgradesUsed, usedToday } from "@/lib/server/rate-limit"
import { sitesAddedToday, visitorIp, visitorKey } from "@/lib/server/visitors"
import type { BudgetResponse } from "@/lib/types"

/* GET /api/budget (Plan §7): what's left today, for screen 1's "{n} new sites left today". */
export async function GET(request: Request) {
  await connection()
  const settings = env()
  const now = Date.now()
  try {
    const visitor = visitorKey(visitorIp(request.headers), now, settings.visitorSalt)
    const site = new URL(request.url).searchParams.get("site")?.toLowerCase().replace(/^www\./, "").slice(0, 253)
    const [llmUsed, sitesAdded, upgrades] = await Promise.all([
      usedToday(now),
      sitesAddedToday(visitor),
      site ? upgradesUsed(site, now) : Promise.resolve(0),
    ])
    return Response.json({
      llmRemaining: Math.max(0, settings.dailyCap - llmUsed),
      sitesRemaining: Math.max(0, settings.maxNewSitesPerVisitor - sitesAdded),
      ...(site ? { upgradesRemaining: Math.max(0, settings.liveUpgradesPerSite - upgrades) } : {}),
    } satisfies BudgetResponse)
  } catch (error) {
    console.error("[budget] unhandled", error)
    // Unknown is better than a wrong zero: screen 1 then just leaves the caption out.
    return Response.json({ error: { code: "server_error", message: "Couldn't read today's allowance." } }, { status: 500 })
  }
}
