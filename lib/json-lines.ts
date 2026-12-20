/*
 * Pretty-prints JSON as lines and marks the ones that enrichment added (Brief §6, JSON diff viewer).
 * A line is "added" when its path, or an ancestor's, is in addedPaths ("site.cat", "imp.0.pmp").
 */
export type JsonLine = { text: string; added: boolean }

function isAdded(path: string, added: string[]) {
  return added.some((a) => path === a || path.startsWith(`${a}.`))
}

export function jsonLines(value: unknown, addedPaths: string[] = []): JsonLine[] {
  const lines: JsonLine[] = []

  function emit(v: unknown, indent: number, key: string | null, path: string, trailingComma: boolean) {
    const pad = "  ".repeat(indent)
    const prefix = key === null ? "" : `${JSON.stringify(key)}: `
    const comma = trailingComma ? "," : ""
    const added = path !== "" && isAdded(path, addedPaths)

    if (Array.isArray(v) || (v !== null && typeof v === "object")) {
      const entries: [string, unknown][] = Array.isArray(v)
        ? v.map((item, i) => [String(i), item])
        : Object.entries(v as Record<string, unknown>)
      const [open, close] = Array.isArray(v) ? ["[", "]"] : ["{", "}"]
      if (entries.length === 0) {
        lines.push({ text: `${pad}${prefix}${open}${close}${comma}`, added })
        return
      }
      // Short arrays of primitives stay on one line, like ["IAB-HomeImprovement"].
      if (Array.isArray(v) && v.every((item) => item === null || typeof item !== "object")) {
        lines.push({ text: `${pad}${prefix}${JSON.stringify(v).replace(/,/g, ", ")}${comma}`, added })
        return
      }
      lines.push({ text: `${pad}${prefix}${open}`, added })
      entries.forEach(([k, item], i) => {
        const childPath = path === "" ? k : `${path}.${k}`
        emit(item, indent + 1, Array.isArray(v) ? null : k, childPath, i < entries.length - 1)
      })
      lines.push({ text: `${pad}${close}${comma}`, added })
      return
    }
    lines.push({ text: `${pad}${prefix}${JSON.stringify(v)}${comma}`, added })
  }

  emit(value, 0, null, "", false)
  return lines
}

/** The compact "Added to the bid request" lines for the side panel: one line per added field. */
export function addedSummary(after: Record<string, unknown>, addedPaths: string[]): string[] {
  const out: string[] = []
  const site = after.site as Record<string, unknown> | undefined
  if (addedPaths.includes("site.cat") && site) out.push(`"cat": ${JSON.stringify(site.cat)}`)
  if (addedPaths.includes("site.content") && site) {
    const content = site.content as { keywords: string }
    const kw = content.keywords.length > 42 ? `${content.keywords.slice(0, 42)}…` : content.keywords
    out.push(`"keywords": ${JSON.stringify(kw)}`)
  }
  if (addedPaths.includes("imp.0.pmp")) {
    const imp = (after.imp as { pmp: { deals: { id: string }[] } }[])[0]
    out.push(`"deals": [{ "id": ${JSON.stringify(imp.pmp.deals[0].id)} }]`)
  }
  return out
}
