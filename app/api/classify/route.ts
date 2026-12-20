import { z } from "zod"
import { classifyPage } from "@/lib/server/classify"
import { checkUrlSafety } from "@/lib/server/url-safety"
import { cleanUrl, domainOf } from "@/lib/url"
import type { ApiError } from "@/lib/types"

/*
 * POST /api/classify { url, site, reason } (PRD F1, Plan §7). The route validates the input;
 * lib/server/classify.ts does the work inside the 9 s deadline (D4).
 */
const Body = z.object({
  url: z.string().max(2048),
  site: z.string().max(253),
  reason: z.enum(["precrawl", "upgrade"]),
})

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
  const site = body.site.toLowerCase().replace(/^www\./, "")
  if (domainOf(cleanUrl(body.url)) !== site) return fail(400, "other_domain", `Paste a page from ${site}`)

  try {
    // Example sites never reach here (the browser scripts them), so every upgrade is a real one.
    return Response.json(await classifyPage(body.url, body.reason === "upgrade" ? { upgradeFor: site } : {}))
  } catch (error) {
    console.error("[classify] unhandled", error)
    return fail(500, "server_error", "Couldn't classify this page. Try again.")
  }
}
