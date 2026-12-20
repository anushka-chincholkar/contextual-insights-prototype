import { z } from "zod"
import { putLabel } from "@/lib/server/cache"
import { quickLabel } from "@/lib/quick-label"
import { cleanUrl, isWebAddress, INVALID_URL_MESSAGE } from "@/lib/url"
import type { ApiError } from "@/lib/types"

/*
 * POST /api/quick-label { url, title? } (PRD F4, Plan §7): rules only, no fetch, no LLM.
 * The label is stored (never over a full one) so a returning visitor gets it back with the site.
 */
const Body = z.object({ url: z.string().max(2048), title: z.string().max(300).optional(), meta: z.string().max(500).optional() })

export async function POST(request: Request) {
  let body: z.infer<typeof Body>
  try {
    body = Body.parse(await request.json())
  } catch {
    return Response.json({ error: { code: "bad_request", message: "Something went wrong with that request. Try again." } } satisfies ApiError, { status: 400 })
  }
  if (!isWebAddress(body.url))
    return Response.json({ error: { code: "invalid_url", message: INVALID_URL_MESSAGE } } satisfies ApiError, { status: 400 })

  const label = quickLabel(cleanUrl(body.url), body.title, body.meta)
  try {
    await putLabel(label)
  } catch (error) {
    // Storing is a convenience for the return path; the label itself is still good.
    console.error("[quick-label] store failed", error)
  }
  return Response.json({ label })
}
