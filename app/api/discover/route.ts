import { z } from "zod"
import { discoverSite } from "@/lib/server/discover"
import { env } from "@/lib/server/env"
import { checkUrlSafety } from "@/lib/server/url-safety"
import { visitorIp, visitorKey } from "@/lib/server/visitors"
import type { ApiError } from "@/lib/types"

/* POST /api/discover { url } (PRD F3, Plan §3.1 and §7). The work is in lib/server/discover.ts. */
const Body = z.object({ url: z.string().max(2048) })

function fail(status: number, code: string, message: string) {
  return Response.json({ error: { code, message } } satisfies ApiError, { status })
}

export async function POST(request: Request) {
  let body: z.infer<typeof Body>
  try {
    body = Body.parse(await request.json())
  } catch {
    return fail(400, "bad_request", "Something went wrong with that request. Try again.")
  }
  const check = checkUrlSafety(body.url)
  if (!check.ok) return fail(400, "invalid_url", check.message)

  try {
    const visitor = visitorKey(visitorIp(request.headers), Date.now(), env().visitorSalt)
    const outcome = await discoverSite(body.url, visitor)
    if (!outcome.ok) return fail(429, outcome.code, outcome.message)
    return Response.json(outcome.response)
  } catch (error) {
    console.error("[discover] unhandled", error)
    return fail(500, "server_error", "We couldn't look through your site. Try again.")
  }
}
