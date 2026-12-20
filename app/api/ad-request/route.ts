import { z } from "zod"
import { adRequest } from "@/lib/server/ad-request"
import { cleanUrl, domainOf, isWebAddress, INVALID_URL_MESSAGE } from "@/lib/url"
import type { ApiError } from "@/lib/types"

/* POST /api/ad-request { site, url, title? } (PRD F6, Plan §7). The work is in lib/server/ad-request.ts. */
const Body = z.object({ site: z.string().max(253), url: z.string().max(2048), title: z.string().max(300).optional() })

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
  if (!isWebAddress(body.url)) return fail(400, "invalid_url", INVALID_URL_MESSAGE)
  const site = body.site.toLowerCase().replace(/^www\./, "")
  if (domainOf(cleanUrl(body.url)) !== site) return fail(400, "other_domain", `Paste a page from ${site}`)

  try {
    return Response.json(await adRequest(body.url, site, body.title))
  } catch (error) {
    console.error("[ad-request] unhandled", error)
    return fail(500, "server_error", "The ad request didn't go through. Try again.")
  }
}
